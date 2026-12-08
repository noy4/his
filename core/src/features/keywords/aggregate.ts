import type { DayVisitRow, HistoryItem } from '../../types.ts'
import type { KeywordStats } from './types.ts'
import { parseSearchQuery, type SearchQueryInfo } from './parse.ts'

// Pure Keywords Insights aggregation, shared by the DB query (keywords.ts) and
// the WebUI mock: callers supply the parsed URL rows and the daily counts.

/** Search totals + daily counts from already-scoped rows. */
export function keywordsStatsFrom(
  rows: { item: HistoryItem; info: SearchQueryInfo }[],
  visitDays: DayVisitRow[],
): KeywordStats {
  const terms = new Set<string>()
  let searches = 0
  let firstVisit = 0
  let lastVisit = 0

  for (const { item, info } of rows) {
    searches += item.visitCount
    terms.add(info.term.toLowerCase())
    firstVisit = (firstVisit === 0 || item.firstVisit < firstVisit) ? item.firstVisit : firstVisit
    lastVisit = Math.max(lastVisit, item.lastVisit)
  }

  return {
    totals: {
      searches,
      keywords: terms.size,
      firstVisit,
      lastVisit,
    },
    byDay: keywordsByDay(visitDays),
  }
}

// daily search counts; parseSearchQuery drops LIKE matches that are not real search URLs
function keywordsByDay(visitDays: DayVisitRow[]): KeywordStats['byDay'] {
  const byDay = new Map<string, number>()
  for (const row of visitDays) {
    if (parseSearchQuery(row.url) === null) continue
    byDay.set(row.day, (byDay.get(row.day) ?? 0) + row.visits)
  }
  return [...byDay.entries()]
    .map(([day, visits]) => ({ day, visits }))
    .sort((a, b) => a.day.localeCompare(b.day))
}
