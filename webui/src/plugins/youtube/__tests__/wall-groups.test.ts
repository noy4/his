import { describe, expect, it } from 'vitest'
import type { HistoryItem } from '@his/core'
import { AREA_LIMIT, SIDE_LIMIT } from '../wall-metrics.ts'
import { flatWallLayout } from '../thumb-wall-image.ts'
import { periodGroups, groupedWallLayout as makeGroupedLayout, type GalleryPeriod } from '../wall-groups.ts'

function groupedWallLayout(...args: Parameters<typeof makeGroupedLayout>) {
  const layout = makeGroupedLayout(...args)
  if (!layout) throw new Error('Expected a grouped layout')
  return layout
}

let nextId = 1

function item(at: string): HistoryItem {
  const time = new Date(at).getTime()
  return {
    id: nextId++,
    url: `https://www.youtube.com/watch?v=video${nextId}`,
    title: 'Video',
    visitCount: 1,
    typedCount: 0,
    firstVisit: time,
    lastVisit: time,
  }
}

function monthPeriod(month: string): GalleryPeriod {
  return { mode: 'month', month, year: month.slice(0, 4) }
}

function yearPeriod(year: string): GalleryPeriod {
  return { mode: 'year', month: `${year}-12`, year }
}

const allTime: GalleryPeriod = { mode: 'all', month: '2026-12', year: '2026' }

describe('periodGroups', () => {
  it('splits a month into every calendar day, oldest first', () => {
    const groups = periodGroups([
      item('2026-12-03T12:00:00'),
      item('2026-12-03T09:00:00'),
      item('2026-12-31T20:00:00'),
      item('2026-11-30T20:00:00'),
    ], monthPeriod('2026-12'))

    expect(groups).toHaveLength(31)
    expect(groups[2]).toMatchObject({ label: '3' })
    expect(groups[2].items).toHaveLength(2)
    expect(groups[30]).toMatchObject({ label: '31' })
    expect(groups[0].items).toHaveLength(0)
    expect(groups.reduce((sum, group) => sum + group.items.length, 0)).toBe(3)
  })

  it('includes February 29 in leap years', () => {
    expect(periodGroups([], monthPeriod('2024-02'))).toHaveLength(29)
    expect(periodGroups([], monthPeriod('2026-02'))).toHaveLength(28)
  })

  it('splits a year into twelve months named Jan to Dec', () => {
    const groups = periodGroups([
      item('2026-01-05T12:00:00'),
      item('2026-12-24T12:00:00'),
      item('2025-12-24T12:00:00'),
    ], yearPeriod('2026'))

    expect(groups.map((group) => group.label)).toEqual([
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ])
    expect(groups[0].items).toHaveLength(1)
    expect(groups[11].items).toHaveLength(1)
    expect(groups[4].items).toHaveLength(0)
  })

  it('keeps only years with videos for all time, oldest first', () => {
    const groups = periodGroups([
      item('2026-03-01T12:00:00'),
      item('2024-03-01T12:00:00'),
      item('2026-08-01T12:00:00'),
    ], allTime)

    expect(groups.map((group) => group.label)).toEqual(['2024', '2026'])
    expect(groups[1].items).toHaveLength(2)
  })
})

describe('groupedWallLayout', () => {
  it('lays a month on a Sunday-first calendar', () => {
    const groups = periodGroups([item('2026-12-02T12:00:00')], monthPeriod('2026-12'))
    const layout = groupedWallLayout(groups, monthPeriod('2026-12'))

    expect(layout.outerCols).toBe(7)
    // 2026-12-01 is a Tuesday, so two blank cells precede day 1.
    expect(layout.blocks[0].x).toBe(layout.frame.pad + 2 * (layout.blockW + layout.gap * 3))
    expect(layout.blocks[0].y).toBe(layout.frame.pad + layout.frame.titleH + layout.headerH + Math.max(layout.gap, Math.round(layout.labelSize * 0.4)))
    expect(layout.outerRows).toBe(5)
    expect(layout.width).toBeLessThanOrEqual(SIDE_LIMIT)
    expect(layout.width * layout.height).toBeLessThanOrEqual(AREA_LIMIT)
  })

  it('adds a Sunday-first weekday header', () => {
    const groups = periodGroups([], monthPeriod('2026-12'))
    const layout = groupedWallLayout(groups, monthPeriod('2026-12'))

    expect(layout.weekdays?.map((day) => day.label))
      .toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
    expect(layout.weekdays?.[0].y).toBe(layout.frame.pad + layout.frame.titleH)
  })

  it('lays a year on a four by three grid', () => {
    const groups = periodGroups([item('2026-01-02T12:00:00')], yearPeriod('2026'))
    const layout = groupedWallLayout(groups, yearPeriod('2026'))

    expect(layout.outerCols).toBe(4)
    expect(layout.outerRows).toBe(3)
    expect(layout.weekdays).toBeNull()
    expect(layout.blocks[4].x).toBe(layout.frame.pad)
    expect(layout.blocks[4].y).toBe(layout.frame.pad + layout.frame.titleH + Math.max(layout.gap, Math.round(layout.labelSize * 0.4)) + layout.blockH + layout.gap * 3)
  })

  it('shares one tile size sized by the busiest group', () => {
    const busiest = Array.from({ length: 12 }, (_, index) => item(`2026-12-05T0${index % 10}:00:00`))
    const groups = periodGroups([...busiest, item('2026-12-06T12:00:00')], monthPeriod('2026-12'))
    const layout = groupedWallLayout(groups, monthPeriod('2026-12'))

    expect(layout.innerCols * layout.innerRows).toBeGreaterThanOrEqual(12)
    expect(layout.blocks).toHaveLength(31)
    expect(layout.width).toBe(
      layout.frame.pad * 2 + layout.outerCols * layout.blockW + (layout.outerCols - 1) * layout.gap * 3,
    )
  })

  it('fits all-time groups on a sheet near 16:9', () => {
    const items = [
      item('2024-01-02T12:00:00'),
      item('2026-01-02T12:00:00'),
      item('2026-02-02T12:00:00'),
    ]
    const layout = groupedWallLayout(periodGroups(items, allTime), allTime)
    const aspect = layout.width / layout.height

    expect(layout.blocks).toHaveLength(2)
    expect(layout.width).toBeLessThanOrEqual(SIDE_LIMIT)
    expect(layout.height).toBeLessThanOrEqual(SIDE_LIMIT)
    expect(Math.abs(Math.log(aspect / (16 / 9)))).toBeLessThan(Math.log(2))
  })
})

it('returns null when no groups can be laid out', () => {
  expect(makeGroupedLayout([], allTime)).toBeNull()
})

it('returns null when the sheet exceeds the canvas limits', () => {
  expect(flatWallLayout(1_000_000)).toBeNull()
  expect(makeGroupedLayout([{ label: '2026', items: new Array<HistoryItem>(1_000_000) }], allTime)).toBeNull()
})
