import { loadDocument } from './pdfThumbnails'

/** Extracts the first 200 characters of text content from a single PDF page. */
export async function extractPageText(
  sourceFileId: string,
  bytes: Uint8Array,
  sourcePageIndex: number,
): Promise<string> {
  const doc = await loadDocument(sourceFileId, bytes)
  const page = await doc.getPage(sourcePageIndex + 1)
  const content = await page.getTextContent()
  const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
  return text.slice(0, 200)
}
