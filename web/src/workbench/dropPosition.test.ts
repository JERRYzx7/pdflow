import { describe, expect, it } from 'vitest'
import { computeDropRect } from './dropPosition'

const container = { left: 0, top: 0, width: 400, height: 300 }

describe('computeDropRect', () => {
  it('centers the given pixel size on the drop point', () => {
    const result = computeDropRect(100, 100, container, { width: 100, height: 50 })
    expect(result).toEqual({ x: 0.125, y: 0.25, width: 0.25, height: 50 / 300 })
  })

  it('clamps so the box never crosses the left/top edge', () => {
    const result = computeDropRect(0, 0, container, { width: 100, height: 50 })
    expect(result.x).toBe(0)
    expect(result.y).toBe(0)
  })

  it('clamps so the box never crosses the right/bottom edge', () => {
    const result = computeDropRect(400, 300, container, { width: 100, height: 50 })
    expect(result.x).toBeCloseTo(1 - 100 / 400)
    expect(result.y).toBeCloseTo(1 - 50 / 300)
  })

  it('clamps width/height to 1 when the pixel size exceeds the container', () => {
    const result = computeDropRect(200, 150, container, { width: 500, height: 400 })
    expect(result).toEqual({ x: 0, y: 0, width: 1, height: 1 })
  })

  it("offsets by the container's own position, not just the viewport origin", () => {
    const offsetContainer = { left: 50, top: 20, width: 400, height: 300 }
    const result = computeDropRect(150, 120, offsetContainer, { width: 100, height: 50 })
    expect(result).toEqual({ x: 0.125, y: 0.25, width: 0.25, height: 50 / 300 })
  })
})
