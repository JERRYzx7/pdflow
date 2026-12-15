export interface PixelBounds {
  left: number
  top: number
  right: number
  bottom: number
}

export function findAlphaBoundingBox(data: Uint8ClampedArray, width: number, height: number): PixelBounds | null {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3]
      if (alpha === 0) continue
      if (x < left) left = x
      if (y < top) top = y
      if (x + 1 > right) right = x + 1
      if (y + 1 > bottom) bottom = y + 1
    }
  }

  if (left === Infinity) return null
  return { left, top, right, bottom }
}
