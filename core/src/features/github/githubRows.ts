import { sql, type Expression, type ExpressionBuilder, type SqlBool } from 'kysely'
import { parseGithubUrl, type GithubUrlInfo } from './parse.ts'
import type { EpochMs, HistoryItem } from '../../types.ts'
import { hiddenExcluded, periodRange, timeWindow, type Period } from '../../db/query/filters.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { DB } from '../../db/schema.ts'

// github.com rows, parsed to { item, urlInfo }. month ('YYYY-MM') or year ('YYYY') narrows counts.

interface GithubRow {
  id: number
  url: string
  title: string | null
  visit_count: number
  typed_count: number
  first_visit_time: number
  last_visit_time: number
}

// LIKE is ASCII case-insensitive; parseGithubUrl does the exact host check
function githubUrl(eb: ExpressionBuilder<DB, 'urls'>): Expression<SqlBool> {
  return eb.or([
    eb('urls.url', 'like', 'https://github.com/%'),
    eb('urls.url', 'like', 'https://www.github.com/%'),
  ])
}

export async function getGithubRows(db: KyselyDb, period: Period = {}): Promise<{ item: HistoryItem; urlInfo: GithubUrlInfo }[]> {
  const range = periodRange(period)
  const rows: GithubRow[] = range === undefined
    ? await githubAllRows(db)
    : await githubScopedRows(db, range)
  return rows.flatMap((row) => {
    const urlInfo = parseGithubUrl(row.url)
    if (urlInfo === null) return []
    const item: HistoryItem = {
      id: row.id,
      url: row.url,
      title: row.title ?? '',
      visitCount: Number(row.visit_count),
      typedCount: row.typed_count,
      firstVisit: row.first_visit_time,
      lastVisit: row.last_visit_time,
    }
    return [{ item, urlInfo }]
  })
}

function githubAllRows(db: KyselyDb): Promise<GithubRow[]> {
  return db
    .selectFrom('urls')
    .select(['id', 'url', 'title', 'visit_count', 'typed_count', 'first_visit_time', 'last_visit_time'])
    .where(githubUrl)
    .where(hiddenExcluded)
    .execute()
}

// scoped rows: recount from visits (urls cannot scope to a month or year);
// urls-first (crossJoin) so the LIKE filter spares non-github visits — revisit for narrow windows
function githubScopedRows(db: KyselyDb, [start, end]: [EpochMs, EpochMs]): Promise<GithubRow[]> {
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
    .where(githubUrl)
    .where(timeWindow(start, end))
    .where(hiddenExcluded)
    .groupBy('urls.id')
    .execute()
}

// per-(day, url) visit counts + last visit time, for daily charts.
// kind is not classified here (needs parseGithubUrl).
export interface GithubDayRow {
  day: string
  url: string
  visits: number
  lastVisit: EpochMs
}

export async function getGithubVisitDays(db: KyselyDb, period: Period = {}): Promise<GithubDayRow[]> {
  let builder = db
    .selectFrom('urls')
    .crossJoin('visits')
    .select([
      sql<string>`DATE(visits.visit_time / 1000, 'unixepoch', 'localtime')`.as('day'),
      'urls.url as url',
      sql<number>`COUNT(*)`.as('visits'),
      sql<number>`MAX(visits.visit_time)`.as('lastVisit'),
    ])
    .whereRef('visits.url_id', '=', 'urls.id')
    .where(githubUrl)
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
