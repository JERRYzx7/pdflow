export type RadialSector = 'pdf' | 'word' | 'png' | 'jpg'

/** Clockwise starting at 12 o'clock: PDF (top), Word (right), PNG (bottom), JPG (left). */
export const RADIAL_SECTOR_ORDER: RadialSector[] = ['pdf', 'word', 'png', 'jpg']

/**
 * Which sector the pointer at (dx, dy) relative to the menu's center is over,
 * or null when inside the dead zone (cancel) at the center.
 */
export function sectorAt(dx: number, dy: number, deadZoneRadius: number): RadialSector | null {
  if (Math.hypot(dx, dy) < deadZoneRadius) return null

  let angle = (Math.atan2(dx, -dy) * 180) / Math.PI
  if (angle < 0) angle += 360

  const index = Math.floor(angle / 90) % RADIAL_SECTOR_ORDER.length
  return RADIAL_SECTOR_ORDER[index]
}

/**
 * Shifts a menu centered at (x, y) with the given radius so it stays fully
 * inside a viewport of size (viewportWidth, viewportHeight).
 */
export function clampMenuCenter(
  x: number,
  y: number,
  radius: number,
  viewportWidth: number,
  viewportHeight: number,
): { x: number; y: number } {
  return {
    x: Math.min(Math.max(x, radius), viewportWidth - radius),
    y: Math.min(Math.max(y, radius), viewportHeight - radius),
  }
}
