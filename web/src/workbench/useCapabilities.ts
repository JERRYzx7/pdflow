import { useEffect, useState } from 'react'
import { fetchCapabilities, type CapabilitiesResult } from '../api/capabilities'

declare global {
  interface Window {
    /** Injected by the desktop shell (pywebview) with the local backend's actual port. */
    __PDFLOW_API_BASE_URL__?: string
  }
}

function resolveBaseUrl(): string | null {
  if (typeof window !== 'undefined' && window.__PDFLOW_API_BASE_URL__) {
    return window.__PDFLOW_API_BASE_URL__
  }
  return (import.meta.env.VITE_CONVERT_API_URL as string | undefined) ?? null
}

export type UseCapabilitiesResult = CapabilitiesResult | { status: 'loading' }

export function useCapabilities(): UseCapabilitiesResult {
  const [result, setResult] = useState<UseCapabilitiesResult>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetchCapabilities(resolveBaseUrl()).then((next) => {
      if (!cancelled) setResult(next)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return result
}
