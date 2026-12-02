import JSZip from 'jszip'
import type { Page, Rotation, SourceFile } from '../core/types'
import { renderPdfPageToCanvas } from './pdfThumbnails'

export type RadialImageFormat = 'png' | 'jpg'

export interface ImageExportResult {
  filename: string
  blob: Blob
}

function rotateCanvas(source: HTMLCanvasElement, rotation: Rotation): HTMLCanvasElement {
  if (rotation === 0) return source

  const swapped = rotation === 90 || rotation === 270
  const out = document.createElement('canvas')
  out.width = swapped ? source.height : source.width
  out.height = swapped ? source.width : source.height

  const context = out.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D context unavailable')
  }
  context.translate(out.width / 2, out.height / 2)
  context.rotate((rotation * Math.PI) / 180)
  context.drawImage(source, -source.width / 2, -source.height / 2)
  return out
}

async function imageBytesToCanvas(bytes: Uint8Array, rotation: Rotation): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]))
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D context unavailable')
  }
  context.drawImage(bitmap, 0, 0)
  return rotateCanvas(canvas, rotation)
}

async function pageToCanvas(page: Page, source: SourceFile): Promise<HTMLCanvasElement> {
  if (source.kind === 'pdf') {
    const canvas = await renderPdfPageToCanvas(source.id, source.bytes, page.sourcePageIndex, 2)
    return rotateCanvas(canvas, page.rotation)
  }
  return imageBytesToCanvas(source.bytes, page.rotation)
}

function canvasToBlob(canvas: HTMLCanvasElement, format: RadialImageFormat): Promise<Blob> {
  const mimeType = format === 'png' ? 'image/png' : 'image/jpeg'
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas toBlob failed'))),
      mimeType,
      0.92,
    )
  })
}

export async function exportPagesAsImages(
  pages: Page[],
  sources: Map<string, SourceFile>,
  format: RadialImageFormat,
): Promise<ImageExportResult> {
  const files: { name: string; blob: Blob }[] = []
  for (const [index, page] of pages.entries()) {
    const source = sources.get(page.sourceFileId)
    if (!source) {
      throw new Error(`Missing source file: ${page.sourceFileId}`)
    }
    const canvas = await pageToCanvas(page, source)
    const blob = await canvasToBlob(canvas, format)
    files.push({ name: `page-${index + 1}.${format}`, blob })
  }

  if (files.length === 1) {
    return { filename: files[0].name, blob: files[0].blob }
  }

  const zip = new JSZip()
  for (const file of files) zip.file(file.name, file.blob)
  const zipBlob = await zip.generateAsync({ type: 'blob' })
  return { filename: `pages-${format}.zip`, blob: zipBlob }
}
