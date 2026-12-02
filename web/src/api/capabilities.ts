export interface Capabilities {
  mode: 'desktop' | 'cloud'
  officeToPdf: boolean
  pdfToWord: boolean
  reason?: string
}

export type CapabilitiesResult = { status: 'ready'; capabilities: Capabilities } | { status: 'unavailable' }

export async function fetchCapabilities(baseUrl: string | null): Promise<CapabilitiesResult> {
  if (!baseUrl) return { status: 'unavailable' }

  try {
    const response = await fetch(`${baseUrl}/api/capabilities`)
    if (!response.ok) return { status: 'unavailable' }
    const capabilities = (await response.json()) as Capabilities
    return { status: 'ready', capabilities }
  } catch {
    return { status: 'unavailable' }
  }
}
