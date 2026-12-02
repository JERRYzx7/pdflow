import { describe, expect, it } from 'vitest'
import { moveStampByPixels, resizeStampByPixels } from './stampDrag'

const stamp = { x: 0.4, y: 0.4, width: 0.2, height: 0.1 }

describe('moveStampByPixels', () => {
  it('converts a pixel delta into a fraction delta using the container size', () => {
    const result = moveStampByPixels(stamp, 40, 20, 400, 200)

    expect(result).toEqual({ x: 0.5, y: 0.5 })
  })

  it('clamps so the stamp never moves past the left/top edge', () => {
    const result = moveStampByPixels(stamp, -1000, -1000, 400, 200)

    expect(result).toEqual({ x: 0, y: 0 })
  })

  it('clamps so the stamp never moves past the right/bottom edge', () => {
    const result = moveStampByPixels(stamp, 1000, 1000, 400, 200)

    expect(result).toEqual({ x: 0.8, y: 0.9 })
  })
})

describe('resizeStampByPixels', () => {
  it('converts a pixel delta into a fraction delta using the container size', () => {
    const result = resizeStampByPixels(stamp, 40, 20, 400, 200)

    expect(result.width).toBeCloseTo(0.3)
    expect(result.height).toBeCloseTo(0.2)
  })

  it('clamps so the stamp never shrinks below the minimum size', () => {
    const result = resizeStampByPixels(stamp, -1000, -1000, 400, 200)

    expect(result.width).toBeGreaterThan(0)
    expect(result.height).toBeGreaterThan(0)
  })

  it('clamps so the stamp never grows past the page edge', () => {
    const result = resizeStampByPixels(stamp, 1000, 1000, 400, 200)

    expect(result).toEqual({ width: 0.6, height: 0.6 })
  })
})
