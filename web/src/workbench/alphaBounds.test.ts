import { describe, expect, it } from 'vitest'
import { findAlphaBoundingBox } from './alphaBounds'

function makeRgba(width: number, height: number, opaquePixels: Array<[number, number]>): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (const [x, y] of opaquePixels) {
    const i = (y * width + x) * 4
    data[i + 3] = 255
  }
  return data
}

describe('findAlphaBoundingBox', () => {
  it('returns null when every pixel is fully transparent', () => {
    const data = makeRgba(4, 4, [])
    expect(findAlphaBoundingBox(data, 4, 4)).toBeNull()
  })

  it('finds the bounding box of a single opaque pixel', () => {
    const data = makeRgba(10, 10, [[3, 4]])
    expect(findAlphaBoundingBox(data, 10, 10)).toEqual({ left: 3, top: 4, right: 4, bottom: 5 })
  })

  it('finds the bounding box spanning multiple opaque pixels', () => {
    const data = makeRgba(10, 10, [
      [2, 2],
      [7, 2],
      [2, 8],
    ])
    expect(findAlphaBoundingBox(data, 10, 10)).toEqual({ left: 2, top: 2, right: 8, bottom: 9 })
  })

  it('treats any non-zero alpha as opaque', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4)
    const i = (1 * 4 + 1) * 4
    data[i + 3] = 1
    expect(findAlphaBoundingBox(data, 4, 4)).toEqual({ left: 1, top: 1, right: 2, bottom: 2 })
  })
})
