import { describe, expect, it } from 'vitest'
import { displayRectToRawRect } from './stampGeometry'

describe('displayRectToRawRect', () => {
  it('converts a top-left-origin fraction rect to the bottom-left-origin PDF point rect', () => {
    const rect = displayRectToRawRect({ x: 0, y: 0, width: 0.5, height: 0.25 }, 200, 100)

    expect(rect).toEqual({ x: 0, y: 75, width: 100, height: 25 })
  })

  it('places a rect pinned to the bottom-right corner at the PDF origin corner', () => {
    const rect = displayRectToRawRect({ x: 0.8, y: 0.9, width: 0.2, height: 0.1 }, 200, 100)

    expect(rect).toEqual({ x: 160, y: 0, width: 40, height: 10 })
  })
})
