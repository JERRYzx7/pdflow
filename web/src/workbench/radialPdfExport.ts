import { exportOperationList, type ExportResult } from '../core/export'
import type { Page, SourceFile } from '../core/types'

export async function exportPagesAsPdf(pages: Page[], sources: SourceFile[]): Promise<ExportResult> {
  return exportOperationList(
    { pages, splitPoints: [], stamps: [], output: { mode: 'merge', format: 'pdf' } },
    sources,
  )
}
