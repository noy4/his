import type { StatsParams, YoutubeSearchParams } from '@his/core'
import type { RpcCall } from '@/lib/rpc-call'

export function youtubeApi(rpc: RpcCall) {
  return {
    stats: (params?: StatsParams) => rpc('youtube.stats', params),
    search: (params: YoutubeSearchParams) => rpc('youtube.search', params),
  }
}
