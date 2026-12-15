export interface PixelRect {
  left: number
  top: number
  width: number
  height: number
}

export interface PixelSize {
  width: number
  height: number
}

export interface FractionRect {
  x: number
  y: number
  width: number
  height: number
}

function clamp(value: number, min: number, max: number): number {
  const hi = Math.max(max, min)
  return Math.min(Math.max(value, min), hi)
}

export function computeDropRect(
  dropClientX: number,
  dropClientY: number,
  container: PixelRect,
  size: PixelSize,
): FractionRect {
  const width = clamp(size.width / container.width, 0, 1)
  const height = clamp(size.height / container.height, 0, 1)

  const leftPx = dropClientX - container.left - size.width / 2
  const topPx = dropClientY - container.top - size.height / 2

  const x = clamp(leftPx / container.width, 0, 1 - width)
  const y = clamp(topPx / container.height, 0, 1 - height)

  return { x, y, width, height }
}
