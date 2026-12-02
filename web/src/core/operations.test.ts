import { describe, expect, it } from 'vitest'
import {
  deletePages,
  movePages,
  rotatePages,
  setOutput,
  setSplits,
} from './operations'
import type { OperationListState, Page } from './types'

function page(id: string, sourceFileId = 'file-1', sourcePageIndex = 0): Page {
  return { id, sourceFileId, sourcePageIndex, rotation: 0 }
}

function stateWithPages(ids: string[]): OperationListState {
  return {
    pages: ids.map((id) => page(id)),
    splitPoints: [],
    stamps: [],
    output: { mode: 'merge', format: 'pdf' },
  }
}

describe('movePages', () => {
  it('moves a single page before a target page, preserving the rest in order', () => {
    const state = stateWithPages(['a', 'b', 'c', 'd'])

    const result = movePages(state, ['d'], 'b')

    expect(result.pages.map((p) => p.id)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('moves multiple pages together, preserving their relative order', () => {
    const state = stateWithPages(['a', 'b', 'c', 'd'])

    const result = movePages(state, ['d', 'a'], 'b')

    expect(result.pages.map((p) => p.id)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('moves pages to the end when beforePageId is null', () => {
    const state = stateWithPages(['a', 'b', 'c', 'd'])

    const result = movePages(state, ['a', 'c'], null)

    expect(result.pages.map((p) => p.id)).toEqual(['b', 'd', 'a', 'c'])
  })

  it('supports mixing pages from different source files', () => {
    const state: OperationListState = {
      pages: [page('a', 'file-1', 0), page('b', 'file-2', 0), page('c', 'file-1', 1)],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = movePages(state, ['c'], 'a')

    expect(result.pages.map((p) => p.id)).toEqual(['c', 'a', 'b'])
    expect(result.pages.map((p) => p.sourceFileId)).toEqual(['file-1', 'file-1', 'file-2'])
  })
})

describe('deletePages', () => {
  it('removes the given pages and leaves the rest in order', () => {
    const state = stateWithPages(['a', 'b', 'c'])

    const result = deletePages(state, ['b'])

    expect(result.pages.map((p) => p.id)).toEqual(['a', 'c'])
  })

  it('removes split points and stamps that referenced a deleted page', () => {
    const state: OperationListState = {
      ...stateWithPages(['a', 'b', 'c']),
      splitPoints: [{ beforePageId: 'b' }],
      stamps: [{ id: 'stamp-1', pageId: 'b', imageBytes: new Uint8Array(), x: 0, y: 0, width: 1, height: 1 }],
    }

    const result = deletePages(state, ['b'])

    expect(result.splitPoints).toEqual([])
    expect(result.stamps).toEqual([])
  })
})

describe('rotatePages', () => {
  it('rotates the given pages by the given amount, normalized to 0-270', () => {
    const state = stateWithPages(['a', 'b'])

    const result = rotatePages(state, ['a'], 90)

    expect(result.pages.find((p) => p.id === 'a')?.rotation).toBe(90)
    expect(result.pages.find((p) => p.id === 'b')?.rotation).toBe(0)
  })

  it('wraps rotation past 270 back to 0', () => {
    const state = stateWithPages(['a'])
    const rotatedOnce = rotatePages(state, ['a'], 270)

    const result = rotatePages(rotatedOnce, ['a'], 90)

    expect(result.pages[0].rotation).toBe(0)
  })

  it('supports negative rotation', () => {
    const state = stateWithPages(['a'])

    const result = rotatePages(state, ['a'], -90)

    expect(result.pages[0].rotation).toBe(270)
  })
})

describe('setSplits', () => {
  it('replaces split points with the given page ids that exist in the page list', () => {
    const state = stateWithPages(['a', 'b', 'c'])

    const result = setSplits(state, ['b', 'z'])

    expect(result.splitPoints).toEqual([{ beforePageId: 'b' }])
  })
})

describe('setOutput', () => {
  it('replaces the output settings', () => {
    const state = stateWithPages(['a'])

    const result = setOutput(state, { mode: 'split', format: 'pdf' })

    expect(result.output).toEqual({ mode: 'split', format: 'pdf' })
  })
})
