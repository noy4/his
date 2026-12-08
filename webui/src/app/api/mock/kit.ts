import { matchesHidden, type DayVisitRow, type HistoryItem, type SearchPage } from '@his/core'
import { isoDay } from '@/lib/date'
import { MOCK_DISCOVERED, MOCK_ITEMS, MOCK_SOURCES, MOCK_VISITS } from './data'

// Shared mock kit: fixtures, helpers and the hidden-pattern state, used by the
// core mock (client.ts) and the per-plugin mocks (plugins/<x>/mock.ts).

export { MOCK_DISCOVERED, MOCK_ITEMS, MOCK_SOURCES, MOCK_VISITS }

export const DEFAULT_LIMIT = 50

let hiddenPatterns: string[] = []

export function getHiddenPatterns(): string[] {
  return hiddenPatterns
}

export function setHiddenPatterns(patterns: string[]): void {
  hiddenPatterns = patterns
}

export function hiddenUrlCount(patterns: string[]): number {
  if (patterns.length === 0) return 0
  return MOCK_ITEMS.filter((item) => matchesHidden(item.url, patterns)).length
}

export function visibleItems(): HistoryItem[] {
  if (hiddenPatterns.length === 0) return [...MOCK_ITEMS]
  return MOCK_ITEMS.filter((item) => !matchesHidden(item.url, hiddenPatterns))
}

export function byLastVisitDesc(a: HistoryItem, b: HistoryItem): number {
  return b.lastVisit - a.lastVisit || b.id - a.id
}

export type MockPeriod = { month?: string; year?: string }

// visits grouped per (day, url) like the SQL daily query, for the shared aggregate
export function visitDays(period: MockPeriod = {}): DayVisitRow[] {
  const byUrlDay = new Map<string, DayVisitRow>()
  for (const item of visibleItems()) {
    for (const visit of MOCK_VISITS.get(item.id) ?? []) {
      const day = isoDay(visit.visitTime)
      if (!dayInPeriod(day, period)) continue
      const key = `${day}\u0000${item.url}`
      const row = byUrlDay.get(key) ?? { day, url: item.url, title: item.title, visits: 0, lastVisit: 0 }
      row.visits += 1
      row.lastVisit = Math.max(row.lastVisit, visit.visitTime)
      byUrlDay.set(key, row)
    }
  }
  return [...byUrlDay.values()]
}

// raw visit times in the period, for the stats buckets
export function visitTimes(period: MockPeriod = {}): number[] {
  const times: number[] = []
  for (const item of visibleItems()) {
    for (const visit of MOCK_VISITS.get(item.id) ?? []) {
      if (dayInPeriod(isoDay(visit.visitTime), period)) times.push(visit.visitTime)
    }
  }
  return times
}

// day ('YYYY-MM-DD') matches a month ('YYYY-MM') or a year ('YYYY'); month wins
export function dayInPeriod(day: string, { month, year }: MockPeriod = {}): boolean {
  if (month !== undefined) return day.slice(0, 7) === month
  if (year !== undefined) return day.slice(0, 4) === year
  return true
}

// period → item narrowed to that period's visits (counts / first / last), or null if unvisited
export function inPeriod(item: HistoryItem, period: MockPeriod = {}): HistoryItem | null {
  if (period.month === undefined && period.year === undefined) return item
  const visits = (MOCK_VISITS.get(item.id) ?? []).filter((visit) => dayInPeriod(isoDay(visit.visitTime), period))
  if (visits.length === 0) return null
  const times = visits.map((visit) => visit.visitTime)
  return {
    ...item,
    visitCount: visits.length,
    typedCount: visits.filter((visit) => visit.transition === 'typed').length,
    firstVisit: Math.min(...times),
    lastVisit: Math.max(...times),
  }
}

export function encodeCursor(time: number, id: number): string {
  return btoa(`v1.${time}.${id}`)
}

export function decodeCursor(cursor: string): { time: number; id: number } | null {
  try {
    const m = /^v1\.(\d+)\.(\d+)$/.exec(atob(cursor))
    if (m === null) return null
    return { time: Number(m[1]), id: Number(m[2]) }
  } catch {
    return null
  }
}

// rows must be sorted by byLastVisitDesc; keyset on (lastVisit, id)
export function paginate(rows: HistoryItem[], cursorText?: string, limit = DEFAULT_LIMIT): SearchPage {
  const cursor = cursorText ? decodeCursor(cursorText) : null
  const keyed = cursor
    ? rows.filter((it) => it.lastVisit < cursor.time || (it.lastVisit === cursor.time && it.id < cursor.id))
    : rows
  const page = keyed.slice(0, limit)
  const last = page.at(-1)
  const nextCursor = keyed.length > limit && last
    ? encodeCursor(last.lastVisit, last.id)
    : null
  return { items: page, nextCursor }
}
