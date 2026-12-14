export function isDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && !!window.__PDFLOW_API_BASE_URL__
}
