import { fitsSheet, sheetFrame, TARGET_ASPECT, tileHeight, TILE_TIERS, type SheetFrame } from './wall-metrics.ts'

export type WallLayout = {
  cols: number
  rows: number
  tileW: number
  tileH: number
  gap: number
  frame: SheetFrame
  width: number
  height: number
}

export type WallFormat = {
  mime: 'image/png' | 'image/jpeg'
  ext: 'png' | 'jpg'
}

const PNG_AREA_LIMIT = 2_000_000

export function flatWallLayout(count: number): WallLayout {
  if (count === 0) {
    return {
      cols: 0, rows: 0, tileW: 0, tileH: 0, gap: 0,
      frame: { pad: 0, titleH: 0, titleSize: 0 }, width: 0, height: 0,
    }
  }

  for (const tileW of TILE_TIERS) {
    const tileH = tileHeight(tileW)
    const gap = Math.max(4, Math.round(tileW / 40))

    // Estimate the number of columns for a 16:9 sheet, then try rounding both ways.
    const ideal = Math.sqrt(TARGET_ASPECT * count * (tileH + gap) / (tileW + gap))
    const columns = new Set([Math.floor(ideal), Math.ceil(ideal)].map((cols) => Math.max(1, Math.min(count, cols))))
    const candidates = [...columns].map((cols) => {
      const rows = Math.ceil(count / cols)
      const contentW = cols * tileW + (cols - 1) * gap
      const frame = sheetFrame(tileW, contentW)
      const width = contentW + frame.pad * 2
      const height = rows * tileH + (rows - 1) * gap + frame.pad * 2 + frame.titleH
      return { cols, rows, tileW, tileH, gap, frame, width, height }
    })

    const best = candidates
      .filter(({ width, height }) => fitsSheet(width, height))
      .sort((a, b) => aspectError(a) - aspectError(b))[0]
    if (best) return best
  }

  throw new RangeError('Thumbnail sheet exceeds the canvas limits')
}

export function wallFormat({ width, height }: Pick<WallLayout, 'width' | 'height'>): WallFormat {
  return width * height > PNG_AREA_LIMIT
    ? { mime: 'image/jpeg', ext: 'jpg' }
    : { mime: 'image/png', ext: 'png' }
}

function aspectError({ width, height }: WallLayout): number {
  return Math.abs(Math.log((width / height) / TARGET_ASPECT))
}
