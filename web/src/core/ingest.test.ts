import { describe, expect, it } from 'vitest'
import { pageFromImage, pagesFromPdf } from './ingest'
import { createTestPdfBytes, TEST_PNG_BYTES } from './testFixtures'

describe('pagesFromPdf', () => {
  it('creates one Page per PDF page, in order, with rotation 0', async () => {
    const bytes = await createTestPdfBytes([100, 200, 300])

    const pages = await pagesFromPdf({ id: 'file-1', kind: 'pdf', bytes })

    expect(pages).toHaveLength(3)
    expect(pages.map((p) => p.sourcePageIndex)).toEqual([0, 1, 2])
    expect(pages.every((p) => p.sourceFileId === 'file-1')).toBe(true)
    expect(pages.every((p) => p.rotation === 0)).toBe(true)
  })

  it('gives every page a unique id', async () => {
    const bytes = await createTestPdfBytes([100, 100])

    const pages = await pagesFromPdf({ id: 'file-1', kind: 'pdf', bytes })

    expect(new Set(pages.map((p) => p.id)).size).toBe(2)
  })
})

describe('pageFromImage', () => {
  it('creates a single page representing the whole image', () => {
    const page = pageFromImage({ id: 'file-2', kind: 'image', bytes: TEST_PNG_BYTES })

    expect(page.sourceFileId).toBe('file-2')
    expect(page.sourcePageIndex).toBe(0)
    expect(page.rotation).toBe(0)
  })
})
