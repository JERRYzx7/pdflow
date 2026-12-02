export interface DisplayRect {
  /** Fraction (0-1) of the page, measured from the top-left, y down. */
  x: number
  y: number
  width: number
  height: number
}

export interface RawRect {
  /** Absolute position/size in the PDF page's own point space, bottom-left origin, y up. */
  x: number
  y: number
  width: number
  height: number
}

/**
 * Converts a stamp rectangle (top-left origin, y down, as placed in the UI)
 * into the PDF page's own coordinate space (bottom-left origin, y up) that
 * pdf-lib's drawImage expects. The rectangle is defined relative to the
 * page's own raw content, so it travels with the page: rotating the page
 * later (via page.setRotation, a separate viewer hint) rotates the stamp
 * along with it, rather than re-pinning the stamp to the viewer's framing.
 */
export function displayRectToRawRect(rect: DisplayRect, pageWidth: number, pageHeight: number): RawRect {
  return {
    x: rect.x * pageWidth,
    y: pageHeight - (rect.y + rect.height) * pageHeight,
    width: rect.width * pageWidth,
    height: rect.height * pageHeight,
  }
}
