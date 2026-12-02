import { PDFDocument } from 'pdf-lib'

/**
 * Builds a PDF where each page has a distinct width, so tests can tell pages
 * apart after they've been merged/split/exported without reading content streams.
 */
export async function createTestPdfBytes(pageWidths: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  for (const width of pageWidths) {
    doc.addPage([width, 200])
  }
  return doc.save()
}

// A valid, minimal 1x1 transparent PNG.
export const TEST_PNG_BYTES = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUAAScy8CMAAAAASUVORK5CYII=',
  ),
  (c) => c.charCodeAt(0),
)
