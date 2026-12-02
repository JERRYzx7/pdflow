import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { createTestPdfBytes } from '../core/testFixtures'
import type { SourceFile } from '../core/types'
import { exportPagesAsPdf } from './radialPdfExport'

describe('exportPagesAsPdf', () => {
  it('merges just the given pages, in the given order, into one PDF', async () => {
    const bytes = await createTestPdfBytes([100, 200, 300])
    const sources: SourceFile[] = [{ id: 'a', kind: 'pdf', bytes }]
    const pages = [
      { id: 'a-p2', sourceFileId: 'a', sourcePageIndex: 2, rotation: 0 as const },
      { id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 as const },
    ]

    const result = await exportPagesAsPdf(pages, sources)

    expect(result.kind).toBe('pdf')
    const doc = await PDFDocument.load(result.bytes)
    expect(doc.getPages().map((p) => p.getWidth())).toEqual([300, 100])
  })
})
