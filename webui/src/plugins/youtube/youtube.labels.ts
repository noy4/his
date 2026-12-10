import type { YoutubeUrlInfo, YoutubeVisitKind } from '@his/core'
import { fmtNum } from '@/lib/format'

export const YOUTUBE_KIND_LABELS: Record<YoutubeVisitKind, string> = {
  all: 'All',
  video: 'Videos',
  shorts: 'Shorts',
  channel: 'Channels',
  playlist: 'Playlists',
  search: 'Searches',
  other: 'Other',
}

// singular label for a single item's kind
export function youtubeItemLabel(info: YoutubeUrlInfo): string {
  if (info.kind === 'video') return info.shorts ? 'Shorts' : 'Video'
  if (info.kind === 'channel') return 'Channel'
  if (info.kind === 'playlist') return 'Playlist'
  if (info.search) return 'Search'
  return 'YouTube'
}

export function videoCountLabel(count: number): string {
  return `(${fmtNum(count)} ${count === 1 ? 'video' : 'videos'})`
}
