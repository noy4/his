import {
  matchesYoutubeKind, mergeYoutubeRows, parseYoutubeUrl, youtubeStatsFrom,
  type SearchPage, type YoutubeRpcContract, type YoutubeSearchParams, type YoutubeStats,
} from '@his/core'
import type { PluginMock } from '../types'
import { byLastVisitDesc, inPeriod, paginate, visibleItems, visitDays, type MockPeriod } from '@/app/api/mock/kit'

// visible items narrowed to the period, URL variants collapsed (matches the real API)
function mergedPeriodRows(period: MockPeriod = {}) {
  return mergeYoutubeRows(
    visibleItems().flatMap((item) => {
      const info = parseYoutubeUrl(item.url)
      if (info === null) return []
      const it = inPeriod(item, period)
      return it === null ? [] : [{ item: it, urlInfo: info }]
    }),
  )
}

function mockYoutubeSearch(params: YoutubeSearchParams): SearchPage {
  const kind = params.kind ?? 'all'
  const rows = mergedPeriodRows(params)
    .filter(({ urlInfo }) => matchesYoutubeKind(urlInfo, kind))
    .map(({ item }) => item)
    .sort(byLastVisitDesc)
  return paginate(rows, params.cursor, params.limit)
}

function mockYoutubeStats(period: MockPeriod = {}): YoutubeStats {
  return youtubeStatsFrom(mergedPeriodRows(period), visitDays(period))
}

export const youtubeMock: PluginMock<YoutubeRpcContract> = {
  'youtube.stats': async (params) => mockYoutubeStats(params),
  'youtube.search': async (params) => mockYoutubeSearch(params),
}
