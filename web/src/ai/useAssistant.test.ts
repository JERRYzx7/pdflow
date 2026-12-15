import { describe, expect, it } from 'vitest'
import { resolveAssistantReply } from './useAssistant'
import type { AssistantLoopResult } from './assistantLoop'
import type { OperationListState } from '../core/types'

function makeState(): OperationListState {
  return { pages: [], splitPoints: [], stamps: [], output: { mode: 'merge', format: 'pdf' } }
}

describe('resolveAssistantReply', () => {
  it('opens a preview and keeps the assistant text when the loop produced operations', () => {
    const result: AssistantLoopResult = {
      finalState: makeState(),
      operations: ['刪除 1 頁'],
      assistantText: '已經刪除第一頁。',
    }

    const { preview, message } = resolveAssistantReply(result, null)

    expect(preview).toEqual({ state: result.finalState, operations: ['刪除 1 頁'] })
    expect(message).toEqual({ role: 'assistant', text: '已經刪除第一頁。' })
  })

  it('does not open an empty preview when the loop produced no operations, and leaves any existing preview untouched', () => {
    const priorPreview = { state: makeState(), operations: ['刪除 1 頁'] }
    const result: AssistantLoopResult = { finalState: makeState(), operations: [], assistantText: '' }

    const { preview, message } = resolveAssistantReply(result, priorPreview)

    expect(preview).toBe(priorPreview)
    expect(message.role).toBe('assistant')
    expect(message.text.length).toBeGreaterThan(0)
  })

  it('merges new operations onto an existing preview', () => {
    const priorPreview = { state: makeState(), operations: ['刪除 1 頁'] }
    const result: AssistantLoopResult = { finalState: makeState(), operations: ['旋轉 1 頁 90°'], assistantText: '好了。' }

    const { preview } = resolveAssistantReply(result, priorPreview)

    expect(preview?.operations).toEqual(['刪除 1 頁', '旋轉 1 頁 90°'])
  })
})
