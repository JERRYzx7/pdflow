import { describe, expect, it } from 'vitest'
import { detectSourceKind } from './fileKind'

describe('detectSourceKind', () => {
  it('detects PDF by mime type', () => {
    expect(detectSourceKind({ name: 'doc', type: 'application/pdf' })).toBe('pdf')
  })

  it('detects PDF by extension when mime type is missing', () => {
    expect(detectSourceKind({ name: 'scan.PDF', type: '' })).toBe('pdf')
  })

  it('detects PNG and JPEG images by mime type', () => {
    expect(detectSourceKind({ name: 'a', type: 'image/png' })).toBe('image')
    expect(detectSourceKind({ name: 'b', type: 'image/jpeg' })).toBe('image')
  })

  it('detects images by extension when mime type is missing', () => {
    expect(detectSourceKind({ name: 'photo.jpg', type: '' })).toBe('image')
    expect(detectSourceKind({ name: 'photo.png', type: '' })).toBe('image')
  })

  it('treats anything else (e.g. Office files) as unsupported for now', () => {
    expect(detectSourceKind({ name: 'report.docx', type: 'application/vnd.openxmlformats' })).toBe(
      'unsupported',
    )
  })
})
