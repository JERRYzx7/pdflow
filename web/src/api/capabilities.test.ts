import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCapabilities } from './capabilities'

describe('fetchCapabilities', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is unavailable when there is no base URL configured', async () => {
    const result = await fetchCapabilities(null)

    expect(result).toEqual({ status: 'unavailable' })
  })

  it('returns ready with the parsed capabilities on a successful response', async () => {
    const capabilities = { mode: 'desktop', officeToPdf: true, pdfToWord: true }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(capabilities) }),
    )

    const result = await fetchCapabilities('http://127.0.0.1:8000')

    expect(result).toEqual({ status: 'ready', capabilities })
  })

  it('is unavailable when the response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({}) }))

    const result = await fetchCapabilities('http://127.0.0.1:8000')

    expect(result).toEqual({ status: 'unavailable' })
  })

  it('is unavailable when the request throws (e.g. connection refused)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network error')))

    const result = await fetchCapabilities('http://127.0.0.1:8000')

    expect(result).toEqual({ status: 'unavailable' })
  })
})
