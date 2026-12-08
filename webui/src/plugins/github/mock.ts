import {
  matchesKind, mergeRepoRoots, parseGithubUrl, githubStatsFrom,
  type GithubRpcContract, type GithubSearchParams, type GithubStats,
  type HistoryItem, type SearchPage, type GithubUrlInfo,
} from '@his/core'
import type { PluginMock } from '../types'
import { byLastVisitDesc, inPeriod, paginate, visibleItems, visitDays, type MockPeriod } from '@/app/api/mock/kit'

function githubItems(): { item: HistoryItem; urlInfo: GithubUrlInfo }[] {
  return visibleItems().flatMap((item) => {
    const urlInfo = parseGithubUrl(item.url)
    return urlInfo ? [{ item, urlInfo }] : []
  })
}

function githubPeriod(period: MockPeriod = {}): { item: HistoryItem; urlInfo: GithubUrlInfo }[] {
  return githubItems().flatMap(({ item, urlInfo }) => {
    const it = inPeriod(item, period)
    return it ? [{ item: it, urlInfo }] : []
  })
}

function mockGithubStats(period: MockPeriod = {}): GithubStats {
  return githubStatsFrom(githubPeriod(period), visitDays(period))
}

function mockGithubSearch(params: GithubSearchParams): SearchPage {
  const owner = params.owner?.toLowerCase()
  const repo = params.repo?.toLowerCase()
  const kind = params.kind ?? 'all'
  const rows = mergeRepoRoots(githubPeriod(params))
    .filter(({ urlInfo }) => (!owner || urlInfo.owner === owner) && (!repo || urlInfo.repo === repo) && matchesKind(urlInfo, kind))
    .map(({ item }) => item)
    .sort(byLastVisitDesc)
  return paginate(rows, params.cursor, params.limit)
}

export const githubMock: PluginMock<GithubRpcContract> = {
  'github.stats': async (params) => mockGithubStats(params),
  'github.search': async (params) => mockGithubSearch(params),
}
