import type { EpochMs } from '../../types.ts'
import type { Stats } from './types.ts'
import { hostWithoutWww } from '../../util/url.ts'
import { topBy } from '../../util/top.ts'

// Pure Dashboard aggregation, shared by the DB query (stats.ts) and the WebUI
// mock. The input is already scoped: one entry per URL, plus pre-counted visit
// buckets (local time), so callers only decide where the numbers come from.

/** Totals for one URL: its visits and first/last visit time in scope. */
export interface UrlVisits {
  url: string
  visits: number
  firstVisit: EpochMs
  lastVisit: EpochMs
}

export interface VisitBuckets {
  /** 24 slots, local hour */
  byHour: number[]
  /** 7 slots, local weekday (0 = Sunday) */
  byDow: number[]
  /** 'YYYY-MM-DD' ascending */
  byDay: { day: string; visits: number }[]
}

const TOP_DOMAINS = 8
const BUSIEST_DAYS = 5

export function statsFrom(urls: UrlVisits[], buckets: VisitBuckets): Stats {
  const byDomain = new Map<string, number>()
  let visits = 0
  let firstVisit = 0
  let lastVisit = 0
  for (const row of urls) {
    visits += row.visits
    if (firstVisit === 0 || row.firstVisit < firstVisit) firstVisit = row.firstVisit
    if (row.lastVisit > lastVisit) lastVisit = row.lastVisit
    const host = hostWithoutWww(row.url)
    byDomain.set(host, (byDomain.get(host) ?? 0) + row.visits)
  }

  return {
    totals: {
      items: urls.length,
      visits,
      domains: byDomain.size,
      firstVisit,
      lastVisit,
    },
    byHour: buckets.byHour.map((v, hour) => ({ hour, visits: v })),
    byDow: buckets.byDow.map((v, dow) => ({ dow, visits: v })),
    byDay: [...buckets.byDay],
    topDomains: topBy([...byDomain], {
      limit: TOP_DOMAINS,
      score: ([, visits]) => visits,
      key: ([domain]) => domain,
    }).map(([domain, visits]) => ({ domain, visits })),
    busiestDays: topBy(buckets.byDay, {
      limit: BUSIEST_DAYS,
      score: (day) => day.visits,
      key: (day) => day.day,
    }),
  }
}

/** Local-time buckets from raw visit times; mirrors the SQL 'localtime' grouping. */
export function bucketVisits(times: Iterable<EpochMs>): VisitBuckets {
  const byHour = Array.from({ length: 24 }, () => 0)
  const byDow = Array.from({ length: 7 }, () => 0)
  const byDay = new Map<string, number>()
  for (const time of times) {
    const date = new Date(time)
    byHour[date.getHours()] += 1
    byDow[date.getDay()] += 1
    const day = localDay(date)
    byDay.set(day, (byDay.get(day) ?? 0) + 1)
  }
  return {
    byHour,
    byDow,
    byDay: [...byDay]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, visits]) => ({ day, visits })),
  }
}

function localDay(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
