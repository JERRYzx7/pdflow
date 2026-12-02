import type { ExportResult } from '../core/export'

export function exportFileInfo(result: ExportResult): { filename: string; mimeType: string } {
  return result.kind === 'pdf'
    ? { filename: 'output.pdf', mimeType: 'application/pdf' }
    : { filename: 'output.zip', mimeType: 'application/zip' }
}
