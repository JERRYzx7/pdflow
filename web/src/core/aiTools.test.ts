import { describe, expect, it } from 'vitest'
import { executeToolCall } from './aiTools'
import type { PageSummary } from './pageSummary'
import type { OperationListState } from './types'

function makeState(): OperationListState {
  return {
    pages: [
      { id: 'a', sourceFileId: 'f', sourcePageIndex: 0, rotation: 0 },
      { id: 'b', sourceFileId: 'f', sourcePageIndex: 1, rotation: 0 },
      { id: 'c', sourceFileId: 'f', sourcePageIndex: 2, rotation: 0 },
    ],
    splitPoints: [],
    stamps: [],
    output: { mode: 'merge', format: 'pdf' },
  }
}

describe('executeToolCall', () => {
  it('get_pages returns the page summary as the tool result without changing state', () => {
    const state = makeState()
    const summary: PageSummary[] = [{ id: 'a', sourceFileName: 'f.pdf', pageNumber: 1, rotation: 0, text: '' }]

    const result = executeToolCall(state, summary, { name: 'get_pages', arguments: {} })

    expect(result.toolResult).toBe(summary)
    expect(result.state).toBe(state)
    expect(result.description).toBeUndefined()
  })

  it('move_pages moves the given pages and describes the change', () => {
    const state = makeState()

    const result = executeToolCall(state, [], {
      name: 'move_pages',
      arguments: { pageIds: ['c'], beforePageId: 'a' },
    })

    expect(result.state.pages.map((p) => p.id)).toEqual(['c', 'a', 'b'])
    expect(result.description).toContain('1')
  })

  it('delete_pages removes the given pages and describes the change', () => {
    const state = makeState()

    const result = executeToolCall(state, [], { name: 'delete_pages', arguments: { pageIds: ['b'] } })

    expect(result.state.pages.map((p) => p.id)).toEqual(['a', 'c'])
    expect(result.description).toContain('1')
  })

  it('rotate_pages rotates the given pages by the given amount', () => {
    const state = makeState()

    const result = executeToolCall(state, [], {
      name: 'rotate_pages',
      arguments: { pageIds: ['a'], by: 90 },
    })

    expect(result.state.pages.find((p) => p.id === 'a')?.rotation).toBe(90)
  })

  it('set_splits sets split points before the given pages', () => {
    const state = makeState()

    const result = executeToolCall(state, [], {
      name: 'set_splits',
      arguments: { beforePageIds: ['b'] },
    })

    expect(result.state.splitPoints).toEqual([{ beforePageId: 'b' }])
  })

  it('set_output changes the output mode', () => {
    const state = makeState()

    const result = executeToolCall(state, [], { name: 'set_output', arguments: { mode: 'split' } })

    expect(result.state.output.mode).toBe('split')
  })

  it('rejects invalid arguments instead of silently coercing them', () => {
    const state = makeState()

    expect(() =>
      executeToolCall(state, [], { name: 'rotate_pages', arguments: { pageIds: ['a'], by: 'ninety' } }),
    ).toThrow()
    expect(() =>
      executeToolCall(state, [], { name: 'set_output', arguments: { mode: 'shred' } }),
    ).toThrow()
  })

  describe('add_signature', () => {
    const imageBytes = new Uint8Array([1, 2, 3])

    it('stamps the pending signature image onto each given page with the default placement', () => {
      const state = makeState()

      const result = executeToolCall(
        state,
        [],
        { name: 'add_signature', arguments: { pageIds: ['a', 'b'] } },
        { pendingSignatureImage: imageBytes },
      )

      expect(result.state.stamps).toHaveLength(2)
      expect(result.state.stamps.map((s) => s.pageId)).toEqual(['a', 'b'])
      for (const stamp of result.state.stamps) {
        expect(stamp.imageBytes).toBe(imageBytes)
        expect(stamp.x).toBeGreaterThan(0)
        expect(stamp.y).toBeGreaterThan(0)
      }
    })

    it('uses the given position/size when provided', () => {
      const state = makeState()

      const result = executeToolCall(
        state,
        [],
        { name: 'add_signature', arguments: { pageIds: ['a'], x: 0.1, y: 0.2, width: 0.3, height: 0.1 } },
        { pendingSignatureImage: imageBytes },
      )

      expect(result.state.stamps[0]).toMatchObject({ x: 0.1, y: 0.2, width: 0.3, height: 0.1 })
    })

    it('throws when there is no pending signature image to apply', () => {
      const state = makeState()

      expect(() =>
        executeToolCall(state, [], { name: 'add_signature', arguments: { pageIds: ['a'] } }),
      ).toThrow()
    })
  })
})
