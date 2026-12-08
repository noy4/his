import type { SourceEntry } from '../../types.ts'

/** RPC methods owned by the sources feature. */
export interface SourcesRpcContract {
  'sources.list': { params: undefined; result: SourceEntry[] }
}

declare module '../../rpc-contract.ts' {
  interface RpcContract extends SourcesRpcContract {}
}
