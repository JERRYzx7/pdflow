import { PDFDict, PDFDocument, PDFName } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { exportOperationList } from './export'
import { createTestPdfBytes, TEST_PNG_BYTES } from './testFixtures'
import type { OperationListState, SourceFile } from './types'

async function widthsOf(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes)
  return doc.getPages().map((p) => p.getWidth())
}

describe('exportOperationList', () => {
  it('merges pages from multiple source files in the order given by the page list', async () => {
    const fileA = await createTestPdfBytes([100, 101])
    const fileB = await createTestPdfBytes([200])
    const sources: SourceFile[] = [
      { id: 'a', kind: 'pdf', bytes: fileA },
      { id: 'b', kind: 'pdf', bytes: fileB },
    ]
    const state: OperationListState = {
      pages: [
        { id: 'a-p1', sourceFileId: 'a', sourcePageIndex: 1, rotation: 0 },
        { id: 'b-p0', sourceFileId: 'b', sourcePageIndex: 0, rotation: 0 },
        { id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 },
      ],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    expect(result.kind).toBe('pdf')
    expect(await widthsOf(result.bytes)).toEqual([101, 200, 100])
  })

  it('omits deleted pages by simply not including them in the page list', async () => {
    const fileA = await createTestPdfBytes([100, 101, 102])
    const sources: SourceFile[] = [{ id: 'a', kind: 'pdf', bytes: fileA }]
    const state: OperationListState = {
      pages: [
        { id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 },
        { id: 'a-p2', sourceFileId: 'a', sourcePageIndex: 2, rotation: 0 },
      ],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    expect(await widthsOf(result.bytes)).toEqual([100, 102])
  })

  it('applies each page rotation to the exported page', async () => {
    const fileA = await createTestPdfBytes([100])
    const sources: SourceFile[] = [{ id: 'a', kind: 'pdf', bytes: fileA }]
    const state: OperationListState = {
      pages: [{ id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 90 }],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    const doc = await PDFDocument.load(result.bytes)
    expect(doc.getPage(0).getRotation().angle).toBe(90)
  })

  it('embeds an image source as a full page', async () => {
    const sources: SourceFile[] = [{ id: 'img', kind: 'image', bytes: TEST_PNG_BYTES }]
    const state: OperationListState = {
      pages: [{ id: 'img-p0', sourceFileId: 'img', sourcePageIndex: 0, rotation: 0 }],
      splitPoints: [],
      stamps: [],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    const doc = await PDFDocument.load(result.bytes)
    expect(doc.getPageCount()).toBe(1)
  })

  it('splits into a zip of multiple PDFs when output mode is split', async () => {
    const fileA = await createTestPdfBytes([100, 101, 102, 103])
    const sources: SourceFile[] = [{ id: 'a', kind: 'pdf', bytes: fileA }]
    const state: OperationListState = {
      pages: [
        { id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 },
        { id: 'a-p1', sourceFileId: 'a', sourcePageIndex: 1, rotation: 0 },
        { id: 'a-p2', sourceFileId: 'a', sourcePageIndex: 2, rotation: 0 },
        { id: 'a-p3', sourceFileId: 'a', sourcePageIndex: 3, rotation: 0 },
      ],
      splitPoints: [{ beforePageId: 'a-p2' }],
      stamps: [],
      output: { mode: 'split', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    expect(result.kind).toBe('zip')
    const { default: JSZip } = await import('jszip')
    const zip = await JSZip.loadAsync(result.bytes)
    const files = Object.keys(zip.files).sort()
    expect(files).toHaveLength(2)

    const firstBytes = await zip.files[files[0]].async('uint8array')
    const secondBytes = await zip.files[files[1]].async('uint8array')
    expect(await widthsOf(firstBytes)).toEqual([100, 101])
    expect(await widthsOf(secondBytes)).toEqual([102, 103])
  })

  it('draws a stamp image onto the page it is attached to', async () => {
    const fileA = await createTestPdfBytes([100])
    const sources: SourceFile[] = [{ id: 'a', kind: 'pdf', bytes: fileA }]
    const state: OperationListState = {
      pages: [{ id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 }],
      splitPoints: [],
      stamps: [
        { id: 'stamp-1', pageId: 'a-p0', imageBytes: TEST_PNG_BYTES, x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
      ],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    const doc = await PDFDocument.load(result.bytes)
    const resources = doc.getPage(0).node.Resources()
    const xObjects = resources?.lookup(PDFName.of('XObject'))
    expect(xObjects).toBeInstanceOf(PDFDict)
    expect((xObjects as PDFDict).keys().length).toBeGreaterThan(0)
  })

  it('does not draw a stamp attached to a page outside the current segment', async () => {
    const fileA = await createTestPdfBytes([100, 101])
    const sources: SourceFile[] = [{ id: 'a', kind: 'pdf', bytes: fileA }]
    const state: OperationListState = {
      pages: [{ id: 'a-p0', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 }],
      splitPoints: [],
      stamps: [
        { id: 'stamp-1', pageId: 'a-p1-not-included', imageBytes: TEST_PNG_BYTES, x: 0, y: 0, width: 0.2, height: 0.2 },
      ],
      output: { mode: 'merge', format: 'pdf' },
    }

    const result = await exportOperationList(state, sources)

    const doc = await PDFDocument.load(result.bytes)
    const resources = doc.getPage(0).node.Resources()
    const xObjects = resources?.lookup(PDFName.of('XObject'))
    expect(xObjects === undefined || (xObjects as PDFDict).keys().length === 0).toBe(true)
  })
})
