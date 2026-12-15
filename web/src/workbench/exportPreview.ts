import JSZip from 'jszip'
import type { ExportResult } from '../core/export'

export interface ExportPreviewFile {
  name: string
  bytes: Uint8Array
}

export async function extractPreviewFiles(result: ExportResult): Promise<ExportPreviewFile[]> {
  if (result.kind === 'pdf') {
    return [{ name: 'output.pdf', bytes: result.bytes }]
  }

  const zip = await JSZip.loadAsync(result.bytes)
  const entries = Object.values(zip.files)
    .filter((file) => !file.dir)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))

  return Promise.all(
    entries.map(async (file) => ({
      name: file.name,
      bytes: await file.async('uint8array'),
    })),
  )
}
