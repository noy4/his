import type { GithubSearchParams, StatsParams } from '@his/core'
import type { RpcCall } from '@/lib/rpc-call'

export function githubApi(rpc: RpcCall) {
  return {
    stats: (params?: StatsParams) => rpc('github.stats', params),
    search: (params: GithubSearchParams) => rpc('github.search', params),
  }
}
