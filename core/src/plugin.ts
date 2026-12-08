import type { KyselyDb } from './db/db.ts'
import type { RpcHandlersFor } from './rpc-contract.ts'

// Node-side plugin contract

export interface PluginContext {
  db: KyselyDb
}

export type RpcHandler = (params: Record<string, any>) => unknown | Promise<unknown>

/**
 * `Contract` is the plugin's RPC contract. Its handler map must cover every
 * method in that contract; omitting the generic means the plugin owns no methods.
 */
export interface ServerPlugin<Contract extends object = {}> {
  name: string
  handlers: (ctx: PluginContext) => RpcHandlersFor<Contract>
}
