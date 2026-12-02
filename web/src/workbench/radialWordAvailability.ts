import type { UseCapabilitiesResult } from './useCapabilities'

export interface SectorAvailability {
  enabled: boolean
  reason?: string
}

export function wordSectorAvailability(capabilities: UseCapabilitiesResult): SectorAvailability {
  if (capabilities.status === 'loading') {
    return { enabled: false, reason: '偵測轉檔服務中…' }
  }
  if (capabilities.status === 'unavailable') {
    return { enabled: false, reason: '尚未設定轉檔服務' }
  }
  if (!capabilities.capabilities.pdfToWord) {
    return { enabled: false, reason: capabilities.capabilities.reason ?? '轉檔服務目前無法使用' }
  }
  return { enabled: true }
}

export function requiresUploadConfirm(capabilities: UseCapabilitiesResult): boolean {
  return capabilities.status === 'ready' && capabilities.capabilities.mode === 'cloud'
}
