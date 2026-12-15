import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const documentCache = new Map<string, Promise<PDFDocumentProxy>>()

export function loadDocument(sourceFileId: string, bytes: Uint8Array): Promise<PDFDocumentProxy> {
  let doc = documentCache.get(sourceFileId)
  if (!doc) {
    // pdf.js transfers (detaches) the buffer it's given to its worker, so hand it
    // a copy — the original bytes are reused later for export.
    doc = pdfjsLib.getDocument({ data: bytes.slice() }).promise
    documentCache.set(sourceFileId, doc)
  }
  return doc
}

/** Renders a single PDF page to a canvas at the given scale (1 = page's native size). */
export async function renderPdfPageToCanvas(
  sourceFileId: string,
  bytes: Uint8Array,
  sourcePageIndex: number,
  scale: number,
): Promise<HTMLCanvasElement> {
  const doc = await loadDocument(sourceFileId, bytes)
  const page = await doc.getPage(sourcePageIndex + 1)
  const viewport = page.getViewport({ scale })

  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D context unavailable')
  }

  await page.render({ canvasContext: context, viewport, canvas }).promise
  return canvas
}

/** Renders a single PDF page to a data URL, scaled so its width matches maxWidth. */
export async function renderPdfPageThumbnail(
  sourceFileId: string,
  bytes: Uint8Array,
  sourcePageIndex: number,
  maxWidth: number,
): Promise<string> {
  const doc = await loadDocument(sourceFileId, bytes)
  const page = await doc.getPage(sourcePageIndex + 1)
  const baseViewport = page.getViewport({ scale: 1 })
  const canvas = await renderPdfPageToCanvas(sourceFileId, bytes, sourcePageIndex, maxWidth / baseViewport.width)
  return canvas.toDataURL()
}

/** Renders every page of a one-off PDF (e.g. an export result) to thumbnail data URLs. */
export async function renderAllPageThumbnails(bytes: Uint8Array, maxWidth: number): Promise<string[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() })
  try {
    const doc = await loadingTask.promise
    const thumbnails: string[] = []
    for (let pageIndex = 1; pageIndex <= doc.numPages; pageIndex++) {
      const page = await doc.getPage(pageIndex)
      const baseViewport = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: maxWidth / baseViewport.width })

      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      const context = canvas.getContext('2d')
      if (!context) {
        throw new Error('Canvas 2D context unavailable')
      }

      await page.render({ canvasContext: context, viewport, canvas }).promise
      thumbnails.push(canvas.toDataURL())
    }
    return thumbnails
  } finally {
    await loadingTask.destroy()
  }
}
