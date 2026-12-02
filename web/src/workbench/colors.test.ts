import { describe, expect, it } from 'vitest'
import { colorForSource, SOURCE_COLOR_PALETTE } from './colors'

describe('colorForSource', () => {
  it('returns the same color for the same source id', () => {
    expect(colorForSource('file-a')).toBe(colorForSource('file-a'))
  })

  it('returns a color from the palette', () => {
    expect(SOURCE_COLOR_PALETTE).toContain(colorForSource('file-a'))
  })

  it('spreads different ids across the palette rather than always picking the same color', () => {
    const colors = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => colorForSource(id)))

    expect(colors.size).toBeGreaterThan(1)
  })
})
