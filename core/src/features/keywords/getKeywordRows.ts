import type { Expression, ExpressionBuilder, SqlBool } from 'kysely'
import { parseSearchQuery, SEARCH_HOSTS, type SearchQueryInfo } from './parse.ts'
import type { HistoryItem } from '../../types.ts'
import type { Period } from '../../db/query/filters.ts'
import { getUrlRows, getUrlVisitDays, toHistoryItem, type UrlDayRow } from '../../db/query/urlRows.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { DB } from '../../db/schema.ts'

// supported search-engine rows, parsed to { item, info }. month ('YYYY-MM') or year ('YYYY') narrows counts.

// LIKE is ASCII case-insensitive; parseSearchQuery does the exact host/path check
function searchUrl(eb: ExpressionBuilder<DB, 'urls'>): Expression<SqlBool> {
  return eb.or(SEARCH_HOSTS.map((host) => eb('urls.url', 'like', `%://${host}/%`)))
}

export async function getKeywordRows(db: KyselyDb, period: Period = {}): Promise<{ item: HistoryItem; info: SearchQueryInfo }[]> {
  const rows = await getUrlRows(db, searchUrl, period)
  return rows.flatMap((row) => {
    const info = parseSearchQuery(row.url)
    if (info === null) return []
    return [{ item: toHistoryItem(row), info }]
  })
}

// isSearch is decided by parseSearchQuery.
export type KeywordDayRow = UrlDayRow

export function getKeywordVisitDays(db: KyselyDb, period: Period = {}): Promise<KeywordDayRow[]> {
  return getUrlVisitDays(db, searchUrl, period)
}
