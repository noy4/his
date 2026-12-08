import {
  matchesYoutubeKind, mergeYoutubeRows, parseYoutubeUrl, youtubeItemKey,
  type SearchPage, type StatsParams, type YoutubeDayItem, type YoutubeDayItemKind, type YoutubeDayKind,
  type YoutubeSearchParams, type YoutubeStats, type YoutubeUrlInfo,
} from '@his/core'
import { isoDay } from '@/lib/date'
import { MOCK_VISITS, byLastVisitDesc, dayInPeriod, inPeriod, paginate, visibleItems, type MockPeriod } from '@/app/api/mock/kit'

const DAY_TOP = 3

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
  const videos = new Set<string>()
  const shorts = new Set<string>()
  const top = new Map<string, { id: string; shorts: boolean; title: string; url: string; visits: number }>()
  let visits = 0
  let firstVisit = Number.POSITIVE_INFINITY
  let lastVisit = 0
  for (const item of visibleItems()) {
    const info = parseYoutubeUrl(item.url)
    if (info === null) continue
    const it = inPeriod(item, period)
    if (it === null) continue
    visits += it.visitCount
    firstVisit = Math.min(firstVisit, it.firstVisit)
    lastVisit = Math.max(lastVisit, it.lastVisit)
    if (info.kind !== 'video' || info.id === undefined) continue
    const isShort = info.shorts !== undefined
    if (isShort) shorts.add(info.id)
    else videos.add(info.id)
    const prev = top.get(info.id)
    if (prev === undefined) {
      top.set(info.id, { id: info.id, shorts: isShort, title: it.title ?? it.url, url: it.url, visits: it.visitCount })
    } else {
      prev.visits += it.visitCount
      prev.shorts ||= isShort
    }
  }
  return {
    totals: {
      visits,
      videos: videos.size,
      shorts: shorts.size,
      firstVisit: Number.isFinite(firstVisit) ? firstVisit : 0,
      lastVisit,
    },
    byDay: computeYoutubeByDay(period),
    byDayTop: computeYoutubeByDayTop(period),
    kindCounts: computeYoutubeKindCounts(period),
    topVideos: [...top.values()].sort((a, b) => b.visits - a.visits).slice(0, 5),
  }
}

function computeYoutubeKindCounts(period: MockPeriod = {}): YoutubeStats['kindCounts'] {
  const counts: YoutubeStats['kindCounts'] = { all: 0, video: 0, shorts: 0, channel: 0, playlist: 0, search: 0, other: 0 }
  for (const { urlInfo } of mergedPeriodRows(period)) {
    counts.all += 1
    counts[visitKindOf(urlInfo)] += 1
  }
  return counts
}

function dayKindOf(info: YoutubeUrlInfo): YoutubeDayKind {
  return info.kind !== 'video' ? 'other' : info.shorts ? 'shorts' : 'video'
}

function visitKindOf(info: YoutubeUrlInfo): YoutubeDayItemKind {
  if (info.kind === 'video') return info.shorts ? 'shorts' : 'video'
  if (info.kind !== undefined) return info.kind
  return info.search ? 'search' : 'other'
}

function computeYoutubeByDay(period: MockPeriod = {}): YoutubeStats['byDay'] {
  const map = new Map<string, YoutubeStats['byDay'][number]>()
  for (const item of visibleItems()) {
    const info = parseYoutubeUrl(item.url)
    if (info === null) continue
    for (const visit of MOCK_VISITS.get(item.id) ?? []) {
      const day = isoDay(visit.visitTime)
      if (!dayInPeriod(day, period)) continue
      const row = map.get(day) ?? { day, all: 0, video: 0, shorts: 0, other: 0 }
      row.all += 1
      row[dayKindOf(info)] += 1
      map.set(day, row)
    }
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day))
}

function computeYoutubeByDayTop(period: MockPeriod = {}): YoutubeStats['byDayTop'] {
  const days = new Map<string, Record<YoutubeDayKind, Map<string, YoutubeDayItem>>>()
  for (const item of visibleItems()) {
    const info = parseYoutubeUrl(item.url)
    if (info === null) continue
    const key = youtubeItemKey(info, item.url)
    for (const visit of MOCK_VISITS.get(item.id) ?? []) {
      const day = isoDay(visit.visitTime)
      if (!dayInPeriod(day, period)) continue
      const byKind = days.get(day) ?? { video: new Map(), shorts: new Map(), other: new Map() }
      const bucket = byKind[dayKindOf(info)]
      const dayItem = bucket.get(key) ?? {
        key,
        kind: visitKindOf(info),
        id: info.id,
        title: item.title,
        url: item.url,
        visits: 0,
        lastVisit: 0,
      }
      dayItem.visits += 1
      if (visit.visitTime >= dayItem.lastVisit) {
        dayItem.title = item.title
        dayItem.url = item.url
      }
      dayItem.lastVisit = Math.max(dayItem.lastVisit, visit.visitTime)
      bucket.set(key, dayItem)
      days.set(day, byKind)
    }
  }
  return [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, byKind]) => ({
      day,
      video: topRecent([...byKind.video.values()]),
      shorts: topRecent([...byKind.shorts.values()]),
      other: topRecent([...byKind.other.values()]),
    }))
}

function topRecent(items: YoutubeDayItem[]): YoutubeDayItem[] {
  return items
    .sort((a, b) => b.lastVisit - a.lastVisit || b.visits - a.visits || a.key.localeCompare(b.key))
    .slice(0, DAY_TOP)
}

export const youtubeMock = {
  youtube: {
    async stats(params: StatsParams = {}): Promise<YoutubeStats> {
      return mockYoutubeStats(params)
    },
    async search(params: YoutubeSearchParams): Promise<SearchPage> {
      return mockYoutubeSearch(params)
    },
  },
}
