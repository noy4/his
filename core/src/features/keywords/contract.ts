import type { SearchPage, StatsParams } from '../history/types.ts'
import type { KeywordSearchParams, KeywordStats } from './types.ts'

/** RPC methods owned by the keywords feature. */
export interface KeywordsRpcContract {
  'keywords.stats': { params: StatsParams | undefined; result: KeywordStats }
  'keywords.search': { params: KeywordSearchParams; result: SearchPage }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends KeywordsRpcContract {}
}
