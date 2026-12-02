import type { Stamp } from '../core/types'

const MIN_SIZE = 0.03

type StampRect = Pick<Stamp, 'x' | 'y' | 'width' | 'height'>

function clamp(value: number, min: number, max: number): number {
  const hi = Math.max(max, min)
  return Math.min(Math.max(value, min), hi)
}

export function moveStampByPixels(
  stamp: StampRect,
  dxPx: number,
  dyPx: number,
  containerWidthPx: number,
  containerHeightPx: number,
): { x: number; y: number } {
  const x = clamp(stamp.x + dxPx / containerWidthPx, 0, 1 - stamp.width)
  const y = clamp(stamp.y + dyPx / containerHeightPx, 0, 1 - stamp.height)
  return { x, y }
}

export function resizeStampByPixels(
  stamp: StampRect,
  dxPx: number,
  dyPx: number,
  containerWidthPx: number,
  containerHeightPx: number,
): { width: number; height: number } {
  const width = clamp(stamp.width + dxPx / containerWidthPx, MIN_SIZE, 1 - stamp.x)
  const height = clamp(stamp.height + dyPx / containerHeightPx, MIN_SIZE, 1 - stamp.y)
  return { width, height }
}
