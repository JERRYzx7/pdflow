import { describe, expect, it, vi } from 'vitest'
import { runAssistantLoop, type CallModel } from './assistantLoop'
import type { OperationListState } from '../core/types'

function makeState(): OperationListState {
  return {
    pages: [
      { id: 'a', sourceFileId: 'f', sourcePageIndex: 0, rotation: 0 },
      { id: 'b', sourceFileId: 'f', sourcePageIndex: 1, rotation: 0 },
    ],
    splitPoints: [],
    stamps: [],
    output: { mode: 'merge', format: 'pdf' },
  }
}

describe('runAssistantLoop', () => {
  it('applies tool calls in order and returns the final state once the model stops calling tools', async () => {
    const callModel: CallModel = vi
      .fn()
      .mockResolvedValueOnce({
        assistantText: '',
        toolCalls: [{ id: '1', name: 'rotate_pages', arguments: { pageIds: ['a'], by: 90 } }],
        done: false,
      })
      .mockResolvedValueOnce({
        assistantText: '好了，已經旋轉第一頁。',
        toolCalls: [],
        done: true,
      })

    const result = await runAssistantLoop(makeState(), new Map(), new Map(), '幫我把第一頁轉正', callModel)

    expect(result.finalState.pages.find((p) => p.id === 'a')?.rotation).toBe(90)
    expect(result.operations).toEqual(['旋轉 1 頁 90°'])
    expect(result.assistantText).toBe('好了，已經旋轉第一頁。')
  })

  it('feeds get_pages a summary reflecting mutations made earlier in the same turn', async () => {
    const seenPageCounts: number[] = []
    const callModel: CallModel = vi
      .fn()
      .mockImplementationOnce(() => {
        return Promise.resolve({
          assistantText: '',
          toolCalls: [{ id: '1', name: 'delete_pages', arguments: { pageIds: ['b'] } }],
          done: false,
        })
      })
      .mockImplementationOnce((params) => {
        seenPageCounts.push(params.pageSummary.length)
        return Promise.resolve({
          assistantText: '刪除完成。',
          toolCalls: [],
          done: true,
        })
      })

    await runAssistantLoop(makeState(), new Map(), new Map(), '刪掉第二頁', callModel)

    expect(seenPageCounts).toEqual([1])
  })

  it('reports a failed tool call back to the model instead of throwing', async () => {
    const callModel: CallModel = vi
      .fn()
      .mockResolvedValueOnce({
        assistantText: '',
        toolCalls: [{ id: '1', name: 'rotate_pages', arguments: { pageIds: ['a'], by: 'ninety' } }],
        done: false,
      })
      .mockResolvedValueOnce({
        assistantText: '那個角度看起來不是數字，我先跳過了。',
        toolCalls: [],
        done: true,
      })

    const result = await runAssistantLoop(makeState(), new Map(), new Map(), '轉一下', callModel)

    expect(result.finalState.pages.find((p) => p.id === 'a')?.rotation).toBe(0)
    const secondCallArgs = (callModel as unknown as ReturnType<typeof vi.fn>).mock.calls[1][0]
    expect(secondCallArgs.priorToolCalls[0].result).toHaveProperty('error')
  })

  it('passes the tool execution context through to add_signature', async () => {
    const callModel: CallModel = vi
      .fn()
      .mockResolvedValueOnce({
        assistantText: '',
        toolCalls: [{ name: 'add_signature', arguments: { pageIds: ['a'] } }],
        done: false,
      })
      .mockResolvedValueOnce({ assistantText: '簽好了。', toolCalls: [], done: true })

    const result = await runAssistantLoop(
      makeState(),
      new Map(),
      new Map(),
      '幫我在第一頁簽名',
      callModel,
      8,
      { pendingSignatureImage: new Uint8Array([1, 2, 3]) },
    )

    expect(result.finalState.stamps).toHaveLength(1)
    expect(result.finalState.stamps[0].pageId).toBe('a')
  })

  it('throws if the model keeps calling tools past the step limit', async () => {
    const callModel: CallModel = vi.fn().mockResolvedValue({
      assistantText: '',
      toolCalls: [{ id: '1', name: 'rotate_pages', arguments: { pageIds: ['a'], by: 90 } }],
      done: false,
    })

    await expect(
      runAssistantLoop(makeState(), new Map(), new Map(), '一直轉', callModel, 2),
    ).rejects.toThrow()
  })

  it('stops after maxToolCalls even if the model proposed more tool calls in the same step', async () => {
    const callModel: CallModel = vi.fn().mockResolvedValueOnce({
      assistantText: '這兩步都做完了。',
      toolCalls: [
        { id: '1', name: 'delete_pages', arguments: { pageIds: ['b'] } },
        { id: '2', name: 'rotate_pages', arguments: { pageIds: ['a'], by: 90 } },
      ],
      done: false,
    })

    const result = await runAssistantLoop(
      makeState(),
      new Map(),
      new Map(),
      '刪掉第二頁然後轉正第一頁',
      callModel,
      8,
      {},
      1,
    )

    expect(result.operations).toEqual(['刪除 1 頁'])
    expect(result.finalState.pages.find((p) => p.id === 'a')?.rotation).toBe(0)
    expect(callModel).toHaveBeenCalledTimes(1)
  })
})
