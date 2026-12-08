import type { Expression, ExpressionBuilder, SqlBool } from 'kysely'
import { parseGithubUrl, type GithubUrlInfo } from './parse.ts'
import type { HistoryItem } from '../../types.ts'
import type { Period } from '../../db/query/filters.ts'
import { getUrlRows, getUrlVisitDays, toHistoryItem, type UrlDayRow } from '../../db/query/urlRows.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { DB } from '../../db/schema.ts'

// github.com rows, parsed to { item, urlInfo }. month ('YYYY-MM') or year ('YYYY') narrows counts.

// LIKE is ASCII case-insensitive; parseGithubUrl does the exact host check
function githubUrl(eb: ExpressionBuilder<DB, 'urls'>): Expression<SqlBool> {
  return eb.or([
    eb('urls.url', 'like', 'https://github.com/%'),
    eb('urls.url', 'like', 'https://www.github.com/%'),
  ])
}

export async function getGithubRows(db: KyselyDb, period: Period = {}): Promise<{ item: HistoryItem; urlInfo: GithubUrlInfo }[]> {
  const rows = await getUrlRows(db, githubUrl, period)
  return rows.flatMap((row) => {
    const urlInfo = parseGithubUrl(row.url)
    if (urlInfo === null) return []
    return [{ item: toHistoryItem(row), urlInfo }]
  })
}

// kind is not classified here (needs parseGithubUrl).
export type GithubDayRow = UrlDayRow

export function getGithubVisitDays(db: KyselyDb, period: Period = {}): Promise<GithubDayRow[]> {
  return getUrlVisitDays(db, githubUrl, period)
}
