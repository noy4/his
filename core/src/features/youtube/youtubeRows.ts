import type { Expression, ExpressionBuilder, SqlBool } from 'kysely'
import { parseYoutubeUrl, mergeYoutubeRows, type YoutubeUrlInfo } from './parse.ts'
import type { HistoryItem } from '../../types.ts'
import type { Period } from '../../db/query/filters.ts'
import { getUrlRows, getUrlVisitDays, toHistoryItem, type UrlDayRow } from '../../db/query/urlRows.ts'
import type { KyselyDb } from '../../db/db.ts'
import type { DB } from '../../db/schema.ts'

// youtube.com / youtu.be rows, parsed to { item, urlInfo }. month ('YYYY-MM') or year ('YYYY') narrows counts.

// LIKE is ASCII case-insensitive; parseYoutubeUrl does the exact host check
function youtubeUrl(eb: ExpressionBuilder<DB, 'urls'>): Expression<SqlBool> {
  return eb.or([
    eb('urls.url', 'like', 'https://youtube.com/%'),
    eb('urls.url', 'like', 'https://www.youtube.com/%'),
    eb('urls.url', 'like', 'https://m.youtube.com/%'),
    eb('urls.url', 'like', 'https://youtu.be/%'),
  ])
}

export async function getYoutubeRows(db: KyselyDb, period: Period = {}): Promise<{ item: HistoryItem; urlInfo: YoutubeUrlInfo }[]> {
  const rows = await getUrlRows(db, youtubeUrl, period)
  return mergeYoutubeRows(rows.flatMap((row) => {
    const urlInfo = parseYoutubeUrl(row.url)
    if (urlInfo === null) return []
    return [{ item: toHistoryItem(row), urlInfo }]
  }))
}

// kind is not classified here (needs parseYoutubeUrl).
export type YoutubeDayRow = UrlDayRow

export function getYoutubeVisitDays(db: KyselyDb, period: Period = {}): Promise<YoutubeDayRow[]> {
  return getUrlVisitDays(db, youtubeUrl, period)
}
