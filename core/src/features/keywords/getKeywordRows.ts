import { sql, type Expression, type ExpressionBuilder, type SqlBool } from 'kysely'
import { parseSearchQuery, SEARCH_HOSTS, type SearchQueryInfo } from './parse.ts'
import type { EpochMs, HistoryItem } from '../../types.ts'
import { hiddenExcluded, periodRange, timeWindow, type Period } from '../../db/query/filters.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { DB } from '../../db/schema.ts'

// supported search-engine rows, parsed to { item, info }. month ('YYYY-MM') or year ('YYYY') narrows counts.

interface KeywordRow {
  id: number
  url: string
  title: string | null
  visit_count: number | bigint
  typed_count: number
  first_visit_time: number
  last_visit_time: number
}

// LIKE is ASCII case-insensitive; parseSearchQuery does the exact host/path check
function searchUrl(eb: ExpressionBuilder<DB, 'urls'>): Expression<SqlBool> {
  return eb.or(SEARCH_HOSTS.map((host) => eb('urls.url', 'like', `%://${host}/%`)))
}

export async function getKeywordRows(db: KyselyDb, period: Period = {}): Promise<{ item: HistoryItem; info: SearchQueryInfo }[]> {
  const range = periodRange(period)
  const rows: KeywordRow[] = range === undefined
    ? await keywordAllRows(db)
    : await keywordScopedRows(db, range)
  return rows.flatMap((row) => {
    const info = parseSearchQuery(row.url)
    if (info === null) return []
    const item: HistoryItem = {
      id: row.id,
      url: row.url,
      title: row.title ?? '',
      visitCount: Number(row.visit_count),
      typedCount: row.typed_count,
      firstVisit: row.first_visit_time,
      lastVisit: row.last_visit_time,
    }
    return [{ item, info }]
  })
}

// all-time rows: stored urls aggregates, no visits join
function keywordAllRows(db: KyselyDb): Promise<KeywordRow[]> {
  return db
    .selectFrom('urls')
    .select(['id', 'url', 'title', 'visit_count', 'typed_count', 'first_visit_time', 'last_visit_time'])
    .where(searchUrl)
    .where(hiddenExcluded)
    .execute()
}

// scoped rows: recount from visits (urls cannot scope to a month or year)
function keywordScopedRows(db: KyselyDb, [start, end]: [EpochMs, EpochMs]): Promise<KeywordRow[]> {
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
    .where(searchUrl)
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy('urls.id')
    .execute()
}

// per-(day, url) visit counts, for the daily chart. isSearch is decided by parseSearchQuery.
export interface KeywordDayRow {
  day: string
  url: string
  visits: number
}

export async function getKeywordVisitDays(db: KyselyDb, period: Period = {}): Promise<KeywordDayRow[]> {
  let builder = db
    .selectFrom('urls')
    .crossJoin('visits')
    .select([
      sql<string>`DATE(visits.visit_time / 1000, 'unixepoch', 'localtime')`.as('day'),
      'urls.url as url',
      sql<number>`COUNT(*)`.as('visits'),
    ])
    .whereRef('visits.url_id', '=', 'urls.id')
    .where(searchUrl)
    .where(hiddenExcluded)
  const range = periodRange(period)
  if (range !== undefined) {
    const [start, end] = range
    builder = builder.where(timeWindow(start, end))
  }
  return builder
    .groupBy(sql`day`)
    .groupBy('urls.url')
    .orderBy(sql`day`)
    .execute()
}
