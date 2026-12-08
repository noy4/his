import { getKeywordRows, getKeywordVisitDays } from './getKeywordRows.ts'
import { keywordsStatsFrom } from './aggregate.ts'
import type { KeywordStats, KeywordSearchParams } from './types.ts'
import type { StatsParams } from '../history/types.ts'
import type { HistoryItem } from '../../types.ts'
import { clampLimit, decodeCursor, paginate } from '../../db/query/paging.ts'
import type { Page } from '../../db/query/paging.ts'
import type { KyselyDb } from '../../db/db.ts'

// Keywords read API: keywordsStats (aggregate) + keywordsSearch (paged list).
// The counting itself lives in aggregate.ts, shared with the WebUI mock.

/** Search totals + daily counts (month-scoped when given). */
export async function keywordsStats(db: KyselyDb, params: StatsParams = {}): Promise<KeywordStats> {
  const [rows, visitDays] = await Promise.all([
    getKeywordRows(db, params),
    getKeywordVisitDays(db, params),
  ])
  return keywordsStatsFrom(rows, visitDays)
}

/** Paged search terms as HistoryItems, one per term (newest first, month optional). */
export async function keywordsSearch(db: KyselyDb, params: KeywordSearchParams = {}): Promise<Page<HistoryItem>> {
  const limit = clampLimit(params.limit)
  const cursor = params.cursor === undefined
    ? null
    : decodeCursor(params.cursor)

  const rows = collapseTerms(await getKeywordRows(db, params))
  const rowsAfterCursor = cursor === null
    ? rows
    : rows.filter((it) =>
      it.lastVisit < cursor[0]
      || (it.lastVisit === cursor[0] && it.id < cursor[1])
    )
  rowsAfterCursor.sort((a, b) => b.lastVisit - a.lastVisit || b.id - a.id)
  return paginate(rowsAfterCursor, limit, (item) => [item.lastVisit, item.id])
}

// fold URL rows into one HistoryItem per term; id/url/title/lastVisit come from the latest visit
function collapseTerms(rows: { item: HistoryItem; info: { term: string } }[]): HistoryItem[] {
  const byTerm = new Map<string, HistoryItem>()
  for (const { item, info } of rows) {
    const key = info.term.toLowerCase()
    const prev = byTerm.get(key)
    if (prev === undefined) {
      byTerm.set(key, item)
      continue
    }
    prev.visitCount += item.visitCount
    prev.typedCount += item.typedCount
    prev.firstVisit = Math.min(prev.firstVisit, item.firstVisit)
    if (item.lastVisit > prev.lastVisit) {
      prev.id = item.id
      prev.url = item.url
      prev.title = item.title
      prev.lastVisit = item.lastVisit
    }
  }
  return [...byTerm.values()]
}
