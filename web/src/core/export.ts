import JSZip from 'jszip'
import { degrees, PDFDocument, type PDFPage } from 'pdf-lib'
import { displayRectToRawRect } from './stampGeometry'
import type { OperationListState, Page, SourceFile, SplitPoint, Stamp } from './types'

export type ExportResult = { kind: 'pdf'; bytes: Uint8Array } | { kind: 'zip'; bytes: Uint8Array }

function splitIntoSegments(pages: Page[], splitPoints: SplitPoint[]): Page[][] {
  const boundaries = new Set(splitPoints.map((sp) => sp.beforePageId))
  const segments: Page[][] = []
  let current: Page[] = []
  for (const page of pages) {
    if (boundaries.has(page.id) && current.length > 0) {
      segments.push(current)
      current = []
    }
    current.push(page)
  }
  if (current.length > 0) segments.push(current)
  return segments
}

function isPng(bytes: Uint8Array): boolean {
  return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
}

async function embedImage(doc: PDFDocument, bytes: Uint8Array) {
  return isPng(bytes) ? doc.embedPng(bytes) : doc.embedJpg(bytes)
}

async function drawStampsForPage(
  output: PDFDocument,
  outPage: PDFPage,
  page: Page,
  stamps: Stamp[],
): Promise<void> {
  const pageStamps = stamps.filter((s) => s.pageId === page.id)
  if (pageStamps.length === 0) return

  const rawWidth = outPage.getWidth()
  const rawHeight = outPage.getHeight()
  for (const stamp of pageStamps) {
    const image = await embedImage(output, stamp.imageBytes)
    const rect = displayRectToRawRect(stamp, rawWidth, rawHeight)
    outPage.drawImage(image, rect)
  }
}

async function buildPdfForSegment(
  segment: Page[],
  sources: Map<string, SourceFile>,
  stamps: Stamp[],
): Promise<Uint8Array> {
  const output = await PDFDocument.create()
  const sourceDocCache = new Map<string, PDFDocument>()

  for (const page of segment) {
    const source = sources.get(page.sourceFileId)
    if (!source) {
      throw new Error(`Missing source file: ${page.sourceFileId}`)
    }
    if (source.kind === 'pdf') {
      let sourceDoc = sourceDocCache.get(source.id)
      if (!sourceDoc) {
        sourceDoc = await PDFDocument.load(source.bytes)
        sourceDocCache.set(source.id, sourceDoc)
      }
      const [copied] = await output.copyPages(sourceDoc, [page.sourcePageIndex])
      copied.setRotation(degrees(page.rotation))
      output.addPage(copied)
      await drawStampsForPage(output, copied, page, stamps)
    } else {
      const image = await embedImage(output, source.bytes)
      const outPage = output.addPage([image.width, image.height])
      outPage.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
      outPage.setRotation(degrees(page.rotation))
      await drawStampsForPage(output, outPage, page, stamps)
    }
  }

  return output.save()
}

export async function exportOperationList(
  state: OperationListState,
  sources: SourceFile[],
): Promise<ExportResult> {
  const sourceMap = new Map(sources.map((s) => [s.id, s]))
  const segments =
    state.output.mode === 'split'
      ? splitIntoSegments(state.pages, state.splitPoints)
      : [state.pages]

  if (segments.length <= 1) {
    const bytes = await buildPdfForSegment(segments[0] ?? [], sourceMap, state.stamps)
    return { kind: 'pdf', bytes }
  }

  const zip = new JSZip()
  for (const [index, segment] of segments.entries()) {
    const bytes = await buildPdfForSegment(segment, sourceMap, state.stamps)
    zip.file(`output-${index + 1}.pdf`, bytes)
  }
  const zipBytes = await zip.generateAsync({ type: 'uint8array' })
  return { kind: 'zip', bytes: zipBytes }
}
