import { matchesYoutubeKind } from './parse.ts'
import { getYoutubeRows, getYoutubeVisitDays } from './youtubeRows.ts'
import { youtubeStatsFrom } from './aggregate.ts'
import type { YoutubeStats, YoutubeSearchParams } from './types.ts'
import type { StatsParams } from '../history/types.ts'
import type { HistoryItem } from '../../types.ts'
import { clampLimit, decodeCursor, paginate } from '../../db/query/paging.ts'
import type { Page } from '../../db/query/paging.ts'
import type { KyselyDb } from '../../db/db.ts'

// YouTube Insights read API: youtubeStats (aggregate) + youtubeSearch (paged list).
// The counting itself lives in aggregate.ts, shared with the WebUI mock.

/** YouTube totals + top videos (month-scoped when given). */
export async function youtubeStats(db: KyselyDb, params: StatsParams = {}): Promise<YoutubeStats> {
  const [rows, visitDays] = await Promise.all([
    getYoutubeRows(db, params),
    getYoutubeVisitDays(db, params),
  ])
  return youtubeStatsFrom(rows, visitDays)
}

/** Paged YouTube history items with a kind filter (month optional). */
export async function youtubeSearch(db: KyselyDb, params: YoutubeSearchParams = {}): Promise<Page<HistoryItem>> {
  const kind = params.kind ?? 'all'
  const limit = clampLimit(params.limit)
  const cursor = params.cursor === undefined
    ? null
    : decodeCursor(params.cursor)

  const rows = (await getYoutubeRows(db, params))
    .filter(({ urlInfo }) => matchesYoutubeKind(urlInfo, kind))
    .map(({ item }) => item)
  const rowsAfterCursor = cursor === null
    ? rows
    : rows.filter((it) =>
      it.lastVisit < cursor[0]
      || (it.lastVisit === cursor[0] && it.id < cursor[1])
    )
  rowsAfterCursor.sort((a, b) => b.lastVisit - a.lastVisit || b.id - a.id)
  return paginate(rowsAfterCursor, limit, (item) => [item.lastVisit, item.id])
}
