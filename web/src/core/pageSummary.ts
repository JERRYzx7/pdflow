import type { OperationListState, Rotation } from './types'

export interface PageSummary {
  id: string
  sourceFileName: string
  pageNumber: number
  rotation: Rotation
  text: string
}

export function buildPageSummary(
  state: OperationListState,
  fileNamesById: Map<string, string>,
  textByPageId: Map<string, string>,
): PageSummary[] {
  return state.pages.map((page) => ({
    id: page.id,
    sourceFileName: fileNamesById.get(page.sourceFileId) ?? '未知檔案',
    pageNumber: page.sourcePageIndex + 1,
    rotation: page.rotation,
    text: (textByPageId.get(page.id) ?? '').slice(0, 200),
  }))
}
