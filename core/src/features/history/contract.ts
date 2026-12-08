import type { SearchPage, SearchParams, SearchVisitsPage, Stats, StatsParams } from './types.ts'

/** RPC methods owned by the history feature. */
export interface HistoryRpcContract {
  'history.stats': { params: StatsParams | undefined; result: Stats }
  'history.search': { params: SearchParams; result: SearchPage }
  'history.searchVisits': { params: SearchParams; result: SearchVisitsPage }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends HistoryRpcContract {}
}
