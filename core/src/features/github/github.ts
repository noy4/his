import { matchesKind, mergeRepoRoots } from './parse.ts'
import { getGithubRows, getGithubVisitDays } from './githubRows.ts'
import { githubStatsFrom } from './aggregate.ts'
import type { GithubSearchParams, GithubStats } from './types.ts'
import type { StatsParams } from '../history/types.ts'
import type { HistoryItem } from '../../types.ts'
import { clampLimit, decodeCursor, paginate } from '../../db/query/paging.ts'
import type { Page } from '../../db/query/paging.ts'
import type { KyselyDb } from '../../db/db.ts'

// GitHub Insights read API: githubStats (aggregate) + githubSearch (paged list).
// The counting itself lives in aggregate.ts, shared with the WebUI mock.

/** GitHub totals + top repos/owners/items (month-scoped when given). */
export async function githubStats(db: KyselyDb, params: StatsParams = {}): Promise<GithubStats> {
  const [rows, visitDays] = await Promise.all([
    getGithubRows(db, params),
    getGithubVisitDays(db, params),
  ])
  return githubStatsFrom(rows, visitDays)
}

/** Paged GitHub history items with owner/repo/kind filters (month optional). */
export async function githubSearch(db: KyselyDb, params: GithubSearchParams = {}): Promise<Page<HistoryItem>> {
  const owner = params.owner?.toLowerCase()
  const repo = params.repo?.toLowerCase()
  const kind = params.kind ?? 'all'
  const limit = clampLimit(params.limit)
  const cursor = params.cursor === undefined ? null : decodeCursor(params.cursor)

  const matchingRows = (await getGithubRows(db, params))
    .filter(({ urlInfo }) => (
      (owner === undefined || urlInfo.owner === owner)
      && (repo === undefined || urlInfo.repo === repo)
      && matchesKind(urlInfo, kind)
    ))
  const rows = mergeRepoRoots(matchingRows).map(({ item }) => item)
  const rowsAfterCursor = cursor === null
    ? rows
    : rows.filter((it) =>
      it.lastVisit < cursor[0]
      || (it.lastVisit === cursor[0] && it.id < cursor[1])
    )
  rowsAfterCursor.sort((a, b) => b.lastVisit - a.lastVisit || b.id - a.id)
  return paginate(rowsAfterCursor, limit, (item) => [item.lastVisit, item.id])
}
