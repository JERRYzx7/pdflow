import { PDFDocument } from 'pdf-lib'
import type { Page, SourceFile } from './types'

export async function pagesFromPdf(file: SourceFile): Promise<Page[]> {
  const doc = await PDFDocument.load(file.bytes)
  return doc.getPages().map((_, index) => ({
    id: `${file.id}-p${index}`,
    sourceFileId: file.id,
    sourcePageIndex: index,
    rotation: 0,
  }))
}

export function pageFromImage(file: SourceFile): Page {
  return {
    id: `${file.id}-p0`,
    sourceFileId: file.id,
    sourcePageIndex: 0,
    rotation: 0,
  }
}
