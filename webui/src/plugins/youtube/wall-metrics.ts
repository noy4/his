// Dimensions are in pixels. The area limit is in square pixels.
export const TARGET_ASPECT = 16 / 9
export const SIDE_LIMIT = 8192
export const AREA_LIMIT = 16_777_216

// Try wider tiles first and use the first width that fits the sheet.
export const TILE_TIERS = [320, 240, 160, 96, 64, 48, 32]

export type SheetFrame = {
  /** Margin on all four sides. */
  pad: number
  /** Space above the content for the title. */
  titleH: number
  titleSize: number
}

/**
 * The title is sized from the sheet width, so it keeps the same apparent size
 * after the sheet is scaled to fit the panel, whatever the item count.
 */
export function sheetFrame(tileW: number, contentWidth: number): SheetFrame {
  const pad = Math.max(16, Math.round(tileW / 2), Math.round(contentWidth * 0.03))
  const titleSize = Math.max(16, Math.min(96, Math.round(contentWidth / 55)))
  return { pad, titleH: titleSize + Math.round(titleSize * 0.65), titleSize }
}

export function tileHeight(width: number): number {
  return Math.round(width / TARGET_ASPECT)
}

export function fitsSheet(width: number, height: number): boolean {
  return width <= SIDE_LIMIT && height <= SIDE_LIMIT && width * height <= AREA_LIMIT
}
