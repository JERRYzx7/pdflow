import { describe, expect, it, vi } from 'vitest'
import type { AssistantLoopResult } from './assistantLoop'
import type { OperationListState } from '../core/types'

// useAssistant.ts imports all three AI SDK clients; openai and @google/genai require
// Node >=22 at import time, which CI (Node 20) doesn't satisfy, so they're mocked here
// the same way their own client test files do.
vi.mock('openai', () => ({ default: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: vi.fn() }))
vi.mock('@google/genai', () => ({ GoogleGenAI: vi.fn() }))

// extractPageText pulls in pdfjs-dist, whose bundled code reads the global Iterator
// (e.g. Iterator.prototype.join) with no existence guard; that's a Node >=22 global,
// so loading it for real under Node 20 throws. Not needed for this pure-function test.
vi.mock('../workbench/extractPageText', () => ({ extractPageText: vi.fn() }))

const { resolveAssistantReply } = await import('./useAssistant')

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
