import { describe, expect, it } from 'vitest'
import { clampMenuCenter, sectorAt } from './radialSectors'

describe('sectorAt', () => {
  it('returns null inside the dead zone at the center', () => {
    expect(sectorAt(2, 2, 10)).toBeNull()
  })

  it('returns pdf for a point straight up from center (12 o\'clock)', () => {
    expect(sectorAt(0, -100, 10)).toBe('pdf')
  })

  it('returns word for a point to the right of center (3 o\'clock)', () => {
    expect(sectorAt(100, 0, 10)).toBe('word')
  })

  it('returns png for a point straight down from center (6 o\'clock)', () => {
    expect(sectorAt(0, 100, 10)).toBe('png')
  })

  it('returns jpg for a point to the left of center (9 o\'clock)', () => {
    expect(sectorAt(-100, 0, 10)).toBe('jpg')
  })

  it('picks the sector by angle even off the cardinal directions', () => {
    // 45 degrees clockwise from top, still within the "pdf" quadrant (0-90)
    expect(sectorAt(10, -90, 10)).toBe('pdf')
    // just past 90 degrees clockwise from top, into the "word" quadrant
    expect(sectorAt(90, 10, 10)).toBe('word')
  })
})

describe('clampMenuCenter', () => {
  it('leaves the center unchanged when the menu fits fully in the viewport', () => {
    expect(clampMenuCenter(500, 400, 100, 1920, 1080)).toEqual({ x: 500, y: 400 })
  })

  it('pushes the center away from the left/top edges so the menu stays on screen', () => {
    expect(clampMenuCenter(10, 10, 100, 1920, 1080)).toEqual({ x: 100, y: 100 })
  })

  it('pushes the center away from the right/bottom edges so the menu stays on screen', () => {
    expect(clampMenuCenter(1910, 1070, 100, 1920, 1080)).toEqual({ x: 1820, y: 980 })
  })
})
