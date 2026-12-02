import { describe, expect, it } from 'vitest'
import { requiresUploadConfirm, wordSectorAvailability } from './radialWordAvailability'
import type { UseCapabilitiesResult } from './useCapabilities'

describe('wordSectorAvailability', () => {
  it('is disabled with a loading reason while capabilities are still being detected', () => {
    const result = wordSectorAvailability({ status: 'loading' })
    expect(result.enabled).toBe(false)
    expect(result.reason).toBeTruthy()
  })

  it('is disabled with a "no conversion service" reason when capabilities are unreachable', () => {
    const result = wordSectorAvailability({ status: 'unavailable' })
    expect(result.enabled).toBe(false)
    expect(result.reason).toBeTruthy()
  })

  it('is disabled with the backend-provided reason when pdfToWord is false', () => {
    const capabilities: UseCapabilitiesResult = {
      status: 'ready',
      capabilities: { mode: 'desktop', officeToPdf: false, pdfToWord: false, reason: '未安裝 LibreOffice' },
    }
    const result = wordSectorAvailability(capabilities)
    expect(result.enabled).toBe(false)
    expect(result.reason).toBe('未安裝 LibreOffice')
  })

  it('is enabled when pdfToWord is true', () => {
    const capabilities: UseCapabilitiesResult = {
      status: 'ready',
      capabilities: { mode: 'desktop', officeToPdf: true, pdfToWord: true },
    }
    expect(wordSectorAvailability(capabilities)).toEqual({ enabled: true })
  })
})

describe('requiresUploadConfirm', () => {
  it('requires confirmation in cloud mode', () => {
    const capabilities: UseCapabilitiesResult = {
      status: 'ready',
      capabilities: { mode: 'cloud', officeToPdf: true, pdfToWord: true },
    }
    expect(requiresUploadConfirm(capabilities)).toBe(true)
  })

  it('does not require confirmation in desktop mode', () => {
    const capabilities: UseCapabilitiesResult = {
      status: 'ready',
      capabilities: { mode: 'desktop', officeToPdf: true, pdfToWord: true },
    }
    expect(requiresUploadConfirm(capabilities)).toBe(false)
  })

  it('does not require confirmation when capabilities are not ready', () => {
    expect(requiresUploadConfirm({ status: 'unavailable' })).toBe(false)
    expect(requiresUploadConfirm({ status: 'loading' })).toBe(false)
  })
})
