import { addStamp, deletePages, movePages, rotatePages, setOutput, setSplits } from './operations'
import type { PageSummary } from './pageSummary'
import type { OperationListState, OutputSettings } from './types'

export type ToolName =
  | 'get_pages'
  | 'move_pages'
  | 'delete_pages'
  | 'rotate_pages'
  | 'set_splits'
  | 'set_output'
  | 'add_signature'

export interface ToolExecutionContext {
  /** The image currently prepared in the signature panel, if any (drawn or uploaded). */
  pendingSignatureImage?: Uint8Array
}

export interface ToolCall {
  name: ToolName
  arguments: Record<string, unknown>
}

export interface ToolExecution {
  /** JSON-serializable value sent back to the LLM as the tool's result. */
  toolResult: unknown
  /** The resulting Operation List state (unchanged for read-only tools). */
  state: OperationListState
  /** Human-readable description of the change, for the preview UI's change list. Omitted for read-only tools. */
  description?: string
}

export interface ToolSchema {
  name: ToolName
  description: string
  parameters: Record<string, unknown>
}

export const AI_TOOL_SCHEMAS: ToolSchema[] = [
  {
    name: 'get_pages',
    description: '取得目前操作清單中所有頁面的摘要（來源檔名、頁碼、方向、文字片段）。',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'move_pages',
    description: '將指定頁面移動到另一頁之前；beforePageId 為 null 時移到最後。',
    parameters: {
      type: 'object',
      properties: {
        pageIds: { type: 'array', items: { type: 'string' } },
        beforePageId: { type: ['string', 'null'] },
      },
      required: ['pageIds', 'beforePageId'],
    },
  },
  {
    name: 'delete_pages',
    description: '刪除指定的頁面。',
    parameters: {
      type: 'object',
      properties: { pageIds: { type: 'array', items: { type: 'string' } } },
      required: ['pageIds'],
    },
  },
  {
    name: 'rotate_pages',
    description: '將指定頁面旋轉指定角度（90 的倍數，可為負數）。',
    parameters: {
      type: 'object',
      properties: {
        pageIds: { type: 'array', items: { type: 'string' } },
        by: { type: 'number' },
      },
      required: ['pageIds', 'by'],
    },
  },
  {
    name: 'set_splits',
    description: '設定拆分點：輸出時會在這些頁面之前切成新的一份文件。',
    parameters: {
      type: 'object',
      properties: { beforePageIds: { type: 'array', items: { type: 'string' } } },
      required: ['beforePageIds'],
    },
  },
  {
    name: 'set_output',
    description: '設定輸出模式：merge（合併成一份）或 split（依拆分點拆成多份）。',
    parameters: {
      type: 'object',
      properties: { mode: { type: 'string', enum: ['merge', 'split'] } },
      required: ['mode'],
    },
  },
  {
    name: 'add_signature',
    description:
      '將使用者目前在「簽名」面板準備好的簽名圖片（手寫或上傳）蓋到指定頁面上。' +
      '位置／大小為頁面寬高的比例（0-1，從左上角算起），省略時使用預設的右下角位置。' +
      '若使用者尚未準備簽名圖片，呼叫會失敗，請提示使用者先在「簽名」面板建立一個。',
    parameters: {
      type: 'object',
      properties: {
        pageIds: { type: 'array', items: { type: 'string' } },
        x: { type: 'number' },
        y: { type: 'number' },
        width: { type: 'number' },
        height: { type: 'number' },
      },
      required: ['pageIds'],
    },
  },
]

function asStringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) {
    throw new Error(`Invalid argument "${field}": expected an array of strings`)
  }
  return value
}

function optionalNumber(value: unknown, field: string, fallback: number): number {
  if (value === undefined) return fallback
  if (typeof value !== 'number') {
    throw new Error(`Invalid argument "${field}": expected a number`)
  }
  return value
}

let nextAiStampId = 0
function createAiStampId(): string {
  nextAiStampId += 1
  return `ai-stamp-${nextAiStampId}`
}

const DEFAULT_SIGNATURE_RECT = { x: 0.55, y: 0.8, width: 0.35, height: 0.15 }

export function executeToolCall(
  state: OperationListState,
  pageSummary: PageSummary[],
  call: ToolCall,
  context: ToolExecutionContext = {},
): ToolExecution {
  switch (call.name) {
    case 'get_pages':
      return { toolResult: pageSummary, state }

    case 'move_pages': {
      const pageIds = asStringArray(call.arguments.pageIds, 'pageIds')
      const beforePageId = call.arguments.beforePageId
      if (beforePageId !== null && typeof beforePageId !== 'string') {
        throw new Error('Invalid argument "beforePageId": expected a string or null')
      }
      return {
        toolResult: { ok: true },
        state: movePages(state, pageIds, beforePageId),
        description: `移動 ${pageIds.length} 頁`,
      }
    }

    case 'delete_pages': {
      const pageIds = asStringArray(call.arguments.pageIds, 'pageIds')
      return {
        toolResult: { ok: true },
        state: deletePages(state, pageIds),
        description: `刪除 ${pageIds.length} 頁`,
      }
    }

    case 'rotate_pages': {
      const pageIds = asStringArray(call.arguments.pageIds, 'pageIds')
      const by = call.arguments.by
      if (typeof by !== 'number') {
        throw new Error('Invalid argument "by": expected a number')
      }
      return {
        toolResult: { ok: true },
        state: rotatePages(state, pageIds, by),
        description: `旋轉 ${pageIds.length} 頁 ${by}°`,
      }
    }

    case 'set_splits': {
      const beforePageIds = asStringArray(call.arguments.beforePageIds, 'beforePageIds')
      return {
        toolResult: { ok: true },
        state: setSplits(state, beforePageIds),
        description: `設定 ${beforePageIds.length} 個分隔線`,
      }
    }

    case 'set_output': {
      const mode = call.arguments.mode
      if (mode !== 'merge' && mode !== 'split') {
        throw new Error('Invalid argument "mode": expected "merge" or "split"')
      }
      const output: OutputSettings = { ...state.output, mode }
      return {
        toolResult: { ok: true },
        state: setOutput(state, output),
        description: `輸出模式改為${mode === 'merge' ? '合併' : '拆分'}`,
      }
    }

    case 'add_signature': {
      const pageIds = asStringArray(call.arguments.pageIds, 'pageIds')
      if (!context.pendingSignatureImage) {
        throw new Error('尚未準備簽名圖片：請先在「簽名」面板手寫或上傳一個簽名，再請 AI 套用到頁面。')
      }
      const rect = {
        x: optionalNumber(call.arguments.x, 'x', DEFAULT_SIGNATURE_RECT.x),
        y: optionalNumber(call.arguments.y, 'y', DEFAULT_SIGNATURE_RECT.y),
        width: optionalNumber(call.arguments.width, 'width', DEFAULT_SIGNATURE_RECT.width),
        height: optionalNumber(call.arguments.height, 'height', DEFAULT_SIGNATURE_RECT.height),
      }
      let next = state
      for (const pageId of pageIds) {
        next = addStamp(next, {
          id: createAiStampId(),
          pageId,
          imageBytes: context.pendingSignatureImage,
          ...rect,
        })
      }
      return {
        toolResult: { ok: true },
        state: next,
        description: `在 ${pageIds.length} 頁加上簽名`,
      }
    }
  }
}
