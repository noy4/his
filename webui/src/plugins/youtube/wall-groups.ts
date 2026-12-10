import dayjs from 'dayjs'
import type { HistoryItem } from '@his/core'
import { fitsSheet, sheetFrame, TARGET_ASPECT, tileHeight, TILE_TIERS, type SheetFrame } from './wall-metrics.ts'

export type GalleryPeriodMode = 'month' | 'year' | 'all'

export type GalleryPeriod = {
  mode: GalleryPeriodMode
  /** 'YYYY-MM' */
  month: string
  /** 'YYYY' */
  year: string
}

export type GalleryGroup = {
  label: string
  items: HistoryItem[]
}

export type GroupedWallBlock = GalleryGroup & {
  x: number
  y: number
}

export type WeekdayHeader = {
  label: string
  x: number
  y: number
  width: number
}

export type GroupedWallLayout = {
  tileW: number
  tileH: number
  gap: number
  labelH: number
  labelSize: number
  innerCols: number
  innerRows: number
  blockW: number
  blockH: number
  outerCols: number
  outerRows: number
  headerH: number
  frame: SheetFrame
  weekdaySize: number
  weekdays: WeekdayHeader[] | null
  width: number
  height: number
  blocks: GroupedWallBlock[]
}

const MONTH_FORMAT = 'YYYY-MM'
const YEAR_FORMAT = 'YYYY'
const WEEK_COLUMNS = 7
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const YEAR_COLUMNS = 4
const LABEL_MIN_SIZE = 12
const LABEL_MAX_SIZE = 48
const LABEL_SHEET_DIVISOR = 100
const OUTER_GAP_FACTOR = 3

/**
 * Labels are sized from the sheet width, like the title, so they keep the same
 * apparent size after the sheet is scaled to fit the panel, whatever the count.
 */
function labelSizeFor(contentWidth: number): number {
  return Math.min(LABEL_MAX_SIZE, Math.max(LABEL_MIN_SIZE, Math.round(contentWidth / LABEL_SHEET_DIVISOR)))
}

/** Calendar-sized groups for the selected period, oldest first. */
export function periodGroups(items: HistoryItem[], period: GalleryPeriod): GalleryGroup[] {
  if (period.mode === 'month')
    return monthGroups(items, period.month)
  if (period.mode === 'year')
    return yearGroups(items, period.year)
  return allTimeGroups(items)
}

function monthGroups(items: HistoryItem[], month: string): GalleryGroup[] {
  const days = dayjs(`${month}-01`).daysInMonth()
  const buckets = Array.from({ length: days }, (): HistoryItem[] => [])
  for (const item of items) {
    const date = dayjs(item.lastVisit)
    if (date.format(MONTH_FORMAT) !== month) continue
    buckets[date.date() - 1]?.push(item)
  }
  return buckets.map((bucket, index) => ({ label: String(index + 1), items: bucket }))
}

function yearGroups(items: HistoryItem[], year: string): GalleryGroup[] {
  const buckets = Array.from({ length: 12 }, (): HistoryItem[] => [])
  for (const item of items) {
    const date = dayjs(item.lastVisit)
    if (date.format(YEAR_FORMAT) !== year) continue
    buckets[date.month()].push(item)
  }
  return buckets.map((bucket, index) => ({ label: dayjs().month(index).format('MMM'), items: bucket }))
}

function allTimeGroups(items: HistoryItem[]): GalleryGroup[] {
  const buckets = new Map<number, HistoryItem[]>()
  for (const item of items) {
    const year = dayjs(item.lastVisit).year()
    const bucket = buckets.get(year)
    if (bucket) bucket.push(item)
    else buckets.set(year, [item])
  }
  return [...buckets]
    .sort(([a], [b]) => a - b)
    .map(([year, bucket]) => ({ label: String(year), items: bucket }))
}

/**
 * One shared tile size for every group, sized by the busiest one.
 * Month lays groups on a Sunday-first calendar, year on a 4 × 3 grid,
 * all time on the grid that lands closest to 16:9.
 */
export function groupedWallLayout(groups: GalleryGroup[], period: GalleryPeriod): GroupedWallLayout {
  if (groups.length === 0) throw new RangeError('No groups to lay out')

  const capacity = Math.max(...groups.map((group) => group.items.length))
  const innerCols = Math.max(1, Math.ceil(Math.sqrt(capacity)))
  const innerRows = Math.max(1, Math.ceil(capacity / innerCols))
  const lead = period.mode === 'month' ? dayjs(`${period.month}-01`).day() : 0
  const cells = lead + groups.length
  const fixedCols = period.mode === 'month'
    ? WEEK_COLUMNS
    : period.mode === 'year' ? YEAR_COLUMNS : null

  for (const tileW of TILE_TIERS) {
    const tileH = tileHeight(tileW)
    const gap = Math.max(4, Math.round(tileW / 40))
    const blockW = innerCols * tileW + (innerCols - 1) * gap
    const outerGap = gap * OUTER_GAP_FACTOR
    // The column guess only needs the row height; the label size is settled
    // per column count below, once the sheet width is known.
    const gridH = innerRows * tileH + (innerRows - 1) * gap
    const columns = fixedCols === null ? candidateColumns(groups.length, blockW, gridH) : [fixedCols]

    for (const outerCols of columns) {
      const outerRows = Math.ceil(cells / outerCols)
      const contentW = outerCols * blockW + (outerCols - 1) * outerGap
      const labelSize = labelSizeFor(contentW)
      const weekdaySize = labelSize
      const labelGap = Math.max(gap, Math.round(labelSize * 0.4))
      const labelTopGap = Math.max(gap, Math.round(labelSize * 0.4))
      const labelH = labelSize + labelGap
      const headerH = period.mode === 'month' ? weekdaySize + gap * 4 : 0
      const blockH = labelTopGap + labelH + gridH
      const frame = sheetFrame(tileW, contentW)
      const contentX = frame.pad
      const contentY = frame.pad + frame.titleH
      const width = contentW + frame.pad * 2
      const height = contentY + headerH + outerRows * blockH + (outerRows - 1) * outerGap + frame.pad
      if (!fitsSheet(width, height)) continue

      return {
        tileW,
        tileH,
        gap,
        labelH,
        labelSize,
        innerCols,
        innerRows,
        blockW,
        blockH,
        outerCols,
        outerRows,
        headerH,
        frame,
        weekdaySize,
        weekdays: period.mode === 'month'
          ? WEEKDAYS.map((label, index) => ({
              label,
              x: contentX + index * (blockW + outerGap),
              y: contentY,
              width: blockW,
            }))
          : null,
        width,
        height,
        blocks: groups.map((group, index) => {
          const cell = lead + index
          return {
            ...group,
            x: contentX + (cell % outerCols) * (blockW + outerGap),
            y: contentY + headerH + labelTopGap + Math.floor(cell / outerCols) * (blockH + outerGap),
          }
        }),
      }
    }
  }

  throw new RangeError('Thumbnail sheet exceeds the canvas limits')
}

/** Column counts whose sheet lands closest to 16:9 first. */
function candidateColumns(count: number, blockW: number, blockH: number): number[] {
  const ideal = Math.sqrt(TARGET_ASPECT * count * blockH / blockW)
  return [...new Set(
    [Math.floor(ideal), Math.ceil(ideal)].map((cols) => Math.max(1, Math.min(count, cols))),
  )]
}
