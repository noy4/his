import type { SearchPage, StatsParams } from '../history/types.ts'
import type { GithubSearchParams, GithubStats } from './types.ts'

/** RPC methods owned by the GitHub feature. */
export interface GithubRpcContract {
  'github.stats': { params: StatsParams | undefined; result: GithubStats }
  'github.search': { params: GithubSearchParams; result: SearchPage }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends GithubRpcContract {}
}
