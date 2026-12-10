import { parseGithubUrl, type HistoryItem } from '@his/core'
import { groupedWallLayout, periodGroups, type GalleryPeriod } from '../youtube/wall-groups'

export type GalleryEntry = { item: HistoryItem; owner: string; repo: string }

const SHEET_SIDE_MARGIN = 0.03
const SHEET_TITLE_SPACE = 0.036

export function galleryEntries(items: HistoryItem[]): GalleryEntry[] {
  return [...items].sort((a, b) => a.lastVisit - b.lastVisit).flatMap((item) => {
    const info = parseGithubUrl(item.url)
    return info?.repo ? [{ item, owner: info.owner, repo: info.repo }] : []
  })
}

export function githubGroupedGalleryLayout(entries: GalleryEntry[], period: GalleryPeriod) {
  const byItem = new Map(entries.map((entry) => [entry.item, entry]))
  const layout = groupedWallLayout(periodGroups(entries.map((entry) => entry.item), period), period)
  if (!layout) return null
  const { width, height, tileW, tileH, gap, innerCols, labelSize, labelH } = layout
  const position = (x: number, y: number) => ({ left: `${100 * x / width}%`, top: `${100 * y / height}%` })
  return {
    aspect: width / height,
    width,
    height,
    frame: layout.frame,
    titleStyle: {
      ...position(layout.frame.pad, layout.frame.pad),
      fontSize: `${100 * layout.frame.titleSize / width}cqw`,
    },
    weekdays: layout.weekdays?.map((day) => ({ ...day, style: { ...position(day.x + day.width / 2, day.y), transform: 'translateX(-50%)', fontSize: `${100 * layout.weekdaySize / width}cqw` } })),
    blocks: layout.blocks.map((block) => ({
      label: block.label,
      count: block.items.length,
      style: { ...position(block.x, block.y), fontSize: `${100 * labelSize / width}cqw` },
      tiles: block.items.map((item, index) => ({
        entry: byItem.get(item)!,
        style: {
          ...position(block.x + (index % innerCols) * (tileW + gap), block.y + labelH + Math.floor(index / innerCols) * (tileH + gap)),
          width: `${100 * tileW / width}%`,
          height: `${100 * tileH / height}%`,
        },
      })),
    })),
  }
}

export function githubGalleryLayout(count: number) {
  const cols = Math.max(1, Math.min(count, Math.ceil(Math.sqrt(count * 8 / 9))))
  const rows = Math.ceil(count / cols)
  const aspect = cols * 2 / rows
  const contentWidth = 1 - 2 * SHEET_SIDE_MARGIN
  const sheetAspect = 1 / (contentWidth / aspect + 2 * SHEET_SIDE_MARGIN + SHEET_TITLE_SPACE)
  return { cols, rows, aspect, sheetAspect }
}
