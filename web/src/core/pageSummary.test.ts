import { describe, expect, it } from 'vitest'
import { buildPageSummary } from './pageSummary'
import type { OperationListState } from './types'

describe('buildPageSummary', () => {
  it('summarizes each page with its source file name, original page number, rotation, and text', () => {
    const state: OperationListState = {
      pages: [
        { id: 'a-p1', sourceFileId: 'a', sourcePageIndex: 1, rotation: 90 },
        { id: 'b-p0', sourceFileId: 'b', sourcePageIndex: 0, rotation: 0 },
      ],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }
    const fileNamesById = new Map([
      ['a', 'report.pdf'],
      ['b', 'photo.png'],
    ])
    const textByPageId = new Map([['a-p1', 'Quarterly results for the finance team.']])

    const summary = buildPageSummary(state, fileNamesById, textByPageId)

    expect(summary).toEqual([
      { id: 'a-p1', sourceFileName: 'report.pdf', pageNumber: 2, rotation: 90, text: 'Quarterly results for the finance team.' },
      { id: 'b-p0', sourceFileName: 'photo.png', pageNumber: 1, rotation: 0, text: '' },
    ])
  })

  it('falls back to a placeholder name and truncates text to 200 characters', () => {
    const state: OperationListState = {
      pages: [{ id: 'x-p0', sourceFileId: 'missing', sourcePageIndex: 0, rotation: 0 }],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }
    const longText = 'a'.repeat(250)

    const summary = buildPageSummary(state, new Map(), new Map([['x-p0', longText]]))

    expect(summary[0].sourceFileName).toBe('未知檔案')
    expect(summary[0].text).toHaveLength(200)
  })
})
