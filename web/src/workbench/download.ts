import type { ExportResult } from '../core/export'
import { exportFileInfo } from './exportFile'

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  // Revoke after the browser has had a chance to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadExportResult(result: ExportResult): void {
  const { filename, mimeType } = exportFileInfo(result)
  downloadBlob(new Blob([result.bytes as BlobPart], { type: mimeType }), filename)
}
