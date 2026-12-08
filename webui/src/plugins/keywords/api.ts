import type { KeywordSearchParams, StatsParams } from '@his/core'
import type { RpcCall } from '@/lib/rpc-call'

export function keywordsApi(rpc: RpcCall) {
  return {
    stats: (params?: StatsParams) => rpc('keywords.stats', params),
    search: (params: KeywordSearchParams) => rpc('keywords.search', params),
  }
}
