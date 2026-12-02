import { describe, expect, it } from 'vitest'
import { exportFileInfo } from './exportFile'
import type { ExportResult } from '../core/export'

describe('exportFileInfo', () => {
  it('names a merged PDF result output.pdf', () => {
    const result: ExportResult = { kind: 'pdf', bytes: new Uint8Array() }

    expect(exportFileInfo(result)).toEqual({ filename: 'output.pdf', mimeType: 'application/pdf' })
  })

  it('names a split zip result output.zip', () => {
    const result: ExportResult = { kind: 'zip', bytes: new Uint8Array() }

    expect(exportFileInfo(result)).toEqual({ filename: 'output.zip', mimeType: 'application/zip' })
  })
})
