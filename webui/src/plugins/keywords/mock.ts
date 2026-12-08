import {
  keywordsStatsFrom, parseSearchQuery,
  type HistoryItem, type KeywordSearchParams, type KeywordStats, type KeywordsRpcContract,
  type SearchPage, type SearchQueryInfo,
} from '@his/core'
import type { PluginMock } from '../types'
import { byLastVisitDesc, inPeriod, paginate, visibleItems, visitDays, type MockPeriod } from '@/app/api/mock/kit'

function keywordItems(): { item: HistoryItem; info: SearchQueryInfo }[] {
  return visibleItems().flatMap((item) => {
    const info = parseSearchQuery(item.url)
    return info === null ? [] : [{ item, info }]
  })
}

function keywordPeriod(period: MockPeriod = {}): { item: HistoryItem; info: SearchQueryInfo }[] {
  return keywordItems().flatMap(({ item, info }) => {
    const it = inPeriod(item, period)
    return it === null ? [] : [{ item: it, info }]
  })
}

function mockKeywordSearch(params: KeywordSearchParams): SearchPage {
  return paginate(collapseKeywordTerms(keywordPeriod(params)), params.cursor, params.limit)
}

// one HistoryItem per term; id/url/title/lastVisit come from the latest visit
function collapseKeywordTerms(rows: { item: HistoryItem; info: SearchQueryInfo }[]): HistoryItem[] {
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
  return [...byTerm.values()].sort(byLastVisitDesc)
}

function mockKeywordStats(period: MockPeriod = {}): KeywordStats {
  return keywordsStatsFrom(keywordPeriod(period), visitDays(period))
}

export const keywordsMock: PluginMock<KeywordsRpcContract> = {
  'keywords.stats': async (params) => mockKeywordStats(params),
  'keywords.search': async (params) => mockKeywordSearch(params),
}
