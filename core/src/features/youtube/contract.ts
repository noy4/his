import type { SearchPage, StatsParams } from '../history/types.ts'
import type { YoutubeSearchParams, YoutubeStats } from './types.ts'

/** RPC methods owned by the YouTube feature. */
export interface YoutubeRpcContract {
  'youtube.stats': { params: StatsParams | undefined; result: YoutubeStats }
  'youtube.search': { params: YoutubeSearchParams; result: SearchPage }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends YoutubeRpcContract {}
}
