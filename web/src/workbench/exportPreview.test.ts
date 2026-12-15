import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { extractPreviewFiles } from './exportPreview'
import type { ExportResult } from '../core/export'

describe('extractPreviewFiles', () => {
  it('wraps a pdf result as a single output.pdf file', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    const result: ExportResult = { kind: 'pdf', bytes }

    const files = await extractPreviewFiles(result)

    expect(files).toEqual([{ name: 'output.pdf', bytes }])
  })

  it('extracts zip entries in numeric filename order, not string order', async () => {
    const zip = new JSZip()
    for (const n of [1, 10, 11, 2]) {
      zip.file(`output-${n}.pdf`, new Uint8Array([n]))
    }
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const result: ExportResult = { kind: 'zip', bytes }

    const files = await extractPreviewFiles(result)

    expect(files.map((f) => f.name)).toEqual(['output-1.pdf', 'output-2.pdf', 'output-10.pdf', 'output-11.pdf'])
    expect(files.map((f) => Array.from(f.bytes))).toEqual([[1], [2], [10], [11]])
  })
})
