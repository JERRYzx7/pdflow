import { executeToolCall, type ToolCall, type ToolExecutionContext } from '../core/aiTools'
import { buildPageSummary, type PageSummary } from '../core/pageSummary'
import type { OperationListState } from '../core/types'

export interface CallModelParams {
  pageSummary: PageSummary[]
  userMessage: string
  priorToolCalls: { call: ToolCall; result: unknown }[]
}

export interface ModelStep {
  assistantText: string
  toolCalls: ToolCall[]
  done: boolean
}

export type CallModel = (params: CallModelParams) => Promise<ModelStep>

export interface AssistantLoopResult {
  finalState: OperationListState
  operations: string[]
  assistantText: string
}

const DEFAULT_MAX_STEPS = 8

export async function runAssistantLoop(
  initialState: OperationListState,
  fileNamesById: Map<string, string>,
  textByPageId: Map<string, string>,
  userMessage: string,
  callModel: CallModel,
  maxSteps = DEFAULT_MAX_STEPS,
  toolContext: ToolExecutionContext = {},
  maxToolCalls = Infinity,
): Promise<AssistantLoopResult> {
  let state = initialState
  const operations: string[] = []
  const priorToolCalls: { call: ToolCall; result: unknown }[] = []
  let executedToolCalls = 0

  for (let step = 0; step < maxSteps; step++) {
    const pageSummary = buildPageSummary(state, fileNamesById, textByPageId)
    const modelStep = await callModel({ pageSummary, userMessage, priorToolCalls })

    if (modelStep.toolCalls.length === 0) {
      return { finalState: state, operations, assistantText: modelStep.assistantText }
    }

    for (const call of modelStep.toolCalls) {
      const freshSummary = buildPageSummary(state, fileNamesById, textByPageId)
      try {
        const execution = executeToolCall(state, freshSummary, call, toolContext)
        state = execution.state
        if (execution.description) operations.push(execution.description)
        priorToolCalls.push({ call, result: execution.toolResult })
      } catch (err) {
        priorToolCalls.push({ call, result: { error: err instanceof Error ? err.message : String(err) } })
      }
      executedToolCalls++
      if (executedToolCalls >= maxToolCalls) {
        return { finalState: state, operations, assistantText: modelStep.assistantText }
      }
    }
  }

  throw new Error('AI 助理未在預期步驟內完成，請重新嘗試。')
}
