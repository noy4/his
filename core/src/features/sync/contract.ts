import type { SyncOptions, SyncSummary } from '../../types.ts'

/** RPC methods owned by the sync feature. */
export interface SyncRpcContract {
  'sync.run': { params: SyncOptions; result: SyncSummary }
  'sync.status': { params: undefined; result: SyncSummary | null }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends SyncRpcContract {}
}
