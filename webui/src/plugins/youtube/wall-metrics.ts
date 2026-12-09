// Dimensions are in pixels. The area limit is in square pixels.
export const TARGET_ASPECT = 16 / 9
export const SIDE_LIMIT = 8192
export const AREA_LIMIT = 16_777_216

// Try wider tiles first and use the first width that fits the sheet.
export const TILE_TIERS = [320, 240, 160, 96, 64, 48, 32]

export function tileHeight(width: number): number {
  return Math.round(width / TARGET_ASPECT)
}

export function fitsSheet(width: number, height: number): boolean {
  return width <= SIDE_LIMIT && height <= SIDE_LIMIT && width * height <= AREA_LIMIT
}
