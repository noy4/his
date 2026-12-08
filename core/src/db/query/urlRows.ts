import { sql, type Expression, type ExpressionBuilder, type SqlBool } from 'kysely'
import type { EpochMs, HistoryItem } from '../../types.ts'
import { hiddenExcluded, periodRange, timeWindow, type Period } from './filters.ts'
import type { KyselyDb } from '../db.ts'
import type { DB } from '../schema.ts'

// Shared URL row queries for the Insights features (YouTube / GitHub / keywords).
// All-time reads the stored urls aggregates; a month or year recounts from visits.

export interface UrlAggregateRow {
  id: number
  url: string
  title: string | null
  visit_count: number | bigint
  typed_count: number
  first_visit_time: number
  last_visit_time: number
}

export type UrlMatch = (eb: ExpressionBuilder<DB, 'urls'>) => Expression<SqlBool>

export function toHistoryItem(row: UrlAggregateRow): HistoryItem {
  return {
    id: row.id,
    url: row.url,
    title: row.title ?? '',
    visitCount: Number(row.visit_count),
    typedCount: row.typed_count,
    firstVisit: row.first_visit_time,
    lastVisit: row.last_visit_time,
  }
}

export async function getUrlRows(
  db: KyselyDb,
  match: UrlMatch,
  period: Period = {},
): Promise<UrlAggregateRow[]> {
  const range = periodRange(period)
  return range === undefined
    ? urlAllRows(db, match)
    : urlScopedRows(db, range, match)
}

// all-time rows: stored urls aggregates, no visits join
function urlAllRows(db: KyselyDb, match: UrlMatch): Promise<UrlAggregateRow[]> {
  return db
    .selectFrom('urls')
    .select(['id', 'url', 'title', 'visit_count', 'typed_count', 'first_visit_time', 'last_visit_time'])
    .where(match)
    .where(hiddenExcluded)
    .execute()
}

// scoped rows: recount from visits (urls cannot scope to a month or year);
// urls-first (crossJoin) so the host filter spares unrelated visits — revisit for narrow windows
function urlScopedRows(
  db: KyselyDb,
  [start, end]: [EpochMs, EpochMs],
  match: UrlMatch,
): Promise<UrlAggregateRow[]> {
  return db
    .selectFrom('urls')
    .crossJoin('visits')
    .select([
      'urls.id',
      'urls.url',
      'urls.title',
      sql<number>`COUNT(*)`.as('visit_count'),
      sql<number>`SUM(CASE WHEN visits.transition = 'typed' THEN 1 ELSE 0 END)`.as('typed_count'),
      sql<number>`MIN(visits.visit_time)`.as('first_visit_time'),
      sql<number>`MAX(visits.visit_time)`.as('last_visit_time'),
    ])
    .whereRef('visits.url_id', '=', 'urls.id')
    .where(match)
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy('urls.id')
    .execute()
}

export interface UrlDayRow {
  day: string
  url: string
  title: string | null
  visits: number
  lastVisit: EpochMs
}

// per-(day, url) visit counts + last visit time, for the daily charts.
// Callers still classify each URL themselves (YouTube kind, real search host, ...).
export async function getUrlVisitDays(
  db: KyselyDb,
  match: UrlMatch,
  period: Period = {},
): Promise<UrlDayRow[]> {
  let builder = db
    .selectFrom('urls')
    .crossJoin('visits')
    .select([
      sql<string>`DATE(visits.visit_time / 1000, 'unixepoch', 'localtime')`.as('day'),
      'urls.url as url',
      'urls.title as title',
      sql<number>`COUNT(*)`.as('visits'),
      sql<number>`MAX(visits.visit_time)`.as('lastVisit'),
    ])
    .whereRef('visits.url_id', '=', 'urls.id')
    .where(match)
    .where(hiddenExcluded)
  const range = periodRange(period)
  if (range !== undefined) {
    const [start, end] = range
    builder = builder.where(timeWindow(start, end))
  }
  return builder
    .groupBy(sql`day`)
    .groupBy('urls.url')
    .groupBy('urls.title')
    .orderBy(sql`day`)
    .execute()
}
