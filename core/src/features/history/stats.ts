import { sql } from 'kysely'
import type { Stats, StatsParams } from './types.ts'
import type { UrlVisits, VisitBuckets } from './aggregate.ts'
import { statsFrom } from './aggregate.ts'
import { hiddenExcluded, periodRange, timeWindow } from '../../db/query/filters.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { EpochMs } from '../../types.ts'

type Range = [EpochMs, EpochMs]

// Dashboard aggregates; shape mirrors the WebUI Stats 1:1.
// Buckets use server-local time, days 'YYYY-MM-DD'; month ('YYYY-MM') or year
// ('YYYY') scopes everything to that calendar period (totals count URLs
// visited in it). Month wins when both are given.
//
// The counting itself lives in aggregate.ts, shared with the WebUI mock.

// time bucketing uses plain SQL.
export async function stats(db: KyselyDb, { month, year }: StatsParams = {}): Promise<Stats> {
  const range = periodRange({ month, year })
  const [urls, buckets] = await Promise.all([
    range === undefined ? allTimeUrls(db) : periodUrls(db, range),
    visitBuckets(db, range),
  ])
  return statsFrom(urls, buckets)
}

// --- implementation ---

async function allTimeUrls(db: KyselyDb): Promise<UrlVisits[]> {
  const rows = await db
    .selectFrom('urls')
    .select(['url', 'visit_count', 'first_visit_time', 'last_visit_time'])
    .where(hiddenExcluded)
    .execute()
  return rows.map((row) => ({
    url: row.url,
    visits: Number(row.visit_count),
    firstVisit: row.first_visit_time,
    lastVisit: row.last_visit_time,
  }))
}

async function periodUrls(db: KyselyDb, [start, end]: Range): Promise<UrlVisits[]> {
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
  return urlGroups.map((row) => ({
    url: row.url,
    visits: Number(row.visits),
    firstVisit: row.first_visit_time,
    lastVisit: row.last_visit_time,
  }))
}

// hour / weekday / day counts from the visits table, all-time or in a period
async function visitBuckets(db: KyselyDb, range: Range | undefined): Promise<VisitBuckets> {
  const byHour = Array.from({ length: 24 }, () => 0)
  for (const bucket of await visitCounts(db, range, '%H')) {
    byHour[Number(bucket.bucket)] = Number(bucket.visits)
  }

  const byDow = Array.from({ length: 7 }, () => 0)
  for (const bucket of await visitCounts(db, range, '%w')) {
    byDow[Number(bucket.bucket)] = Number(bucket.visits)
  }

  const byDay = (await visitCounts(db, range, 'DATE')).map((bucket) => ({
    day: bucket.bucket,
    visits: Number(bucket.visits),
  }))

  return { byHour, byDow, byDay }
}

// one grouped count per bucket: '%H' hour, '%w' weekday, 'DATE' day (all local)
async function visitCounts(db: KyselyDb, range: Range | undefined, bucket: '%H' | '%w' | 'DATE') {
  const expression = bucket === 'DATE'
    ? sql<string>`DATE(visit_time / 1000, 'unixepoch', 'localtime')`
    : sql<string>`strftime(${bucket}, visit_time / 1000, 'unixepoch', 'localtime')`
  let query = db
    .selectFrom('visits')
    .innerJoin('urls', 'urls.id', 'visits.url_id')
    .select((eb) => [
      expression.as('bucket'),
      eb.fn.countAll().as('visits'),
    ])
    .where(hiddenExcluded)
  if (range !== undefined) query = query.where(timeWindow(range[0], range[1]))
  return query
    .groupBy(sql`bucket`)
    .orderBy(sql`bucket`)
    .execute()
}
