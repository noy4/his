import { sql } from 'kysely'
import type { Stats, StatsParams, StatTotals } from './types.ts'
import { hostWithoutWww } from '../../util/url.ts'
import { topBy } from '../../util/top.ts'
import { hiddenExcluded, periodRange, timeWindow } from '../../db/query/filters.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { EpochMs } from '../../types.ts'

// Dashboard aggregates; shape mirrors the WebUI Stats 1:1.
// Buckets use server-local time, days 'YYYY-MM-DD'; month ('YYYY-MM') or year
// ('YYYY') scopes everything to that calendar period (totals count URLs
// visited in it). Month wins when both are given.

// time bucketing uses plain SQL.
export async function stats(db: KyselyDb, { month, year }: StatsParams = {}): Promise<Stats> {
  const range = periodRange({ month, year })
  return range === undefined
    ? allTimeStats(db)
    : periodStats(db, range)
}

// --- implementation ---

async function allTimeStats(db: KyselyDb): Promise<Stats> {
  const rows = await db
    .selectFrom('urls')
    .select(['url', 'visit_count', 'first_visit_time', 'last_visit_time'])
    .where(hiddenExcluded)
    .execute()

  const byDomain = new Map<string, number>()
  let visits = 0
  let firstVisit = 0
  let lastVisit = 0
  for (const row of rows) {
    visits += row.visit_count
    firstVisit = firstVisit === 0 || row.first_visit_time < firstVisit ? row.first_visit_time : firstVisit
    lastVisit = row.last_visit_time > lastVisit ? row.last_visit_time : lastVisit
    const host = hostWithoutWww(row.url)
    byDomain.set(host, (byDomain.get(host) ?? 0) + row.visit_count)
  }
  const totals: StatTotals = {
    items: rows.length,
    visits,
    domains: byDomain.size,
    firstVisit,
    lastVisit,
  }

  const byHour = Array.from({ length: 24 }, () => 0)
  for (const bucket of await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      sql<string>`strftime('%H', visit_time / 1000, 'unixepoch', 'localtime')`.as('hour'),
      eb.fn.countAll().as('visits'),
    ])
    .where(hiddenExcluded)
    .groupBy(sql`hour`)
    .execute()) {
    byHour[Number(bucket.hour)] = Number(bucket.visits)
  }

  const byDow = Array.from({ length: 7 }, () => 0)
  for (const bucket of await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      sql<string>`strftime('%w', visit_time / 1000, 'unixepoch', 'localtime')`.as('dow'),
      eb.fn.countAll().as('visits'),
    ])
    .where(hiddenExcluded)
    .groupBy(sql`dow`)
    .execute()) {
    byDow[Number(bucket.dow)] = Number(bucket.visits)
  }

  const byDay = (await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      sql<string>`DATE(visit_time / 1000, 'unixepoch', 'localtime')`.as('day'),
      eb.fn.countAll().as('visits'),
    ])
    .where(hiddenExcluded)
    .groupBy(sql`day`)
    .orderBy(sql`day`)
    .execute()).map((row) => ({ day: row.day, visits: Number(row.visits) }))

  const busiestDays = busiestFrom(byDay)

  return {
    totals,
    byHour: byHour.map((v, hour) => ({ hour, visits: v })),
    byDow: byDow.map((v, dow) => ({ dow, visits: v })),
    byDay,
    topDomains: rankDomains(byDomain),
    busiestDays,
  }
}

async function periodStats(db: KyselyDb, [start, end]: readonly [EpochMs, EpochMs]): Promise<Stats> {
  const urlGroups = await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      'urls.url as url',
      eb.fn.countAll().as('visits'),
      eb.fn.min('visits.visit_time').as('first_visit_time'),
      eb.fn.max('visits.visit_time').as('last_visit_time'),
    ])
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy('urls.url')
    .execute()

  const byDomain = new Map<string, number>()
  let visits = 0
  let firstVisit = 0
  let lastVisit = 0
  for (const row of urlGroups) {
    const groupVisits = Number(row.visits)
    visits += groupVisits
    firstVisit = firstVisit === 0 || row.first_visit_time < firstVisit ? row.first_visit_time : firstVisit
    lastVisit = row.last_visit_time > lastVisit ? row.last_visit_time : lastVisit
    const host = hostWithoutWww(row.url)
    byDomain.set(host, (byDomain.get(host) ?? 0) + groupVisits)
  }
  const totals: StatTotals = {
    items: urlGroups.length,
    visits,
    domains: byDomain.size,
    firstVisit,
    lastVisit,
  }

  const byHour = Array.from({ length: 24 }, () => 0)
  for (const bucket of await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      sql<string>`strftime('%H', visit_time / 1000, 'unixepoch', 'localtime')`.as('hour'),
      eb.fn.countAll().as('visits'),
    ])
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy(sql`hour`)
    .execute()) {
    byHour[Number(bucket.hour)] = Number(bucket.visits)
  }

  const byDow = Array.from({ length: 7 }, () => 0)
  for (const bucket of await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      sql<string>`strftime('%w', visit_time / 1000, 'unixepoch', 'localtime')`.as('dow'),
      eb.fn.countAll().as('visits'),
    ])
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy(sql`dow`)
    .execute()) {
    byDow[Number(bucket.dow)] = Number(bucket.visits)
  }

  const byDay = (await db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      sql<string>`DATE(visit_time / 1000, 'unixepoch', 'localtime')`.as('day'),
      eb.fn.countAll().as('visits'),
    ])
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy(sql`day`)
    .orderBy(sql`day`)
    .execute()).map((row) => ({ day: row.day, visits: Number(row.visits) }))

  const busiestDays = busiestFrom(byDay)

  return {
    totals,
    byHour: byHour.map((v, hour) => ({ hour, visits: v })),
    byDow: byDow.map((v, dow) => ({ dow, visits: v })),
    byDay,
    topDomains: rankDomains(byDomain),
    busiestDays,
  }
}

// --- helpers ---

// top 5 days by visits, ties broken by day
function busiestFrom(byDay: { day: string; visits: number }[]): { day: string; visits: number }[] {
  return [...byDay]
    .sort((a, b) => b.visits - a.visits || a.day.localeCompare(b.day))
    .slice(0, 5)
}

function rankDomains(byDomain: Map<string, number>): { domain: string; visits: number }[] {
  return topBy([...byDomain], { limit: 8, score: ([, visits]) => visits, key: ([domain]) => domain })
    .map(([domain, visits]) => ({ domain, visits }))
}
