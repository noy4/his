/**
 * The RPC surface, augmented by each feature's own `contract.ts`:
 *
 * ```ts
 * export interface YoutubeRpcContract {
 *   'youtube.stats': { params: StatsParams | undefined; result: YoutubeStats }
 * }
 * declare module '../../rpc-contract.ts' {
 *   interface RpcContract extends YoutubeRpcContract {}
 * }
 * ```
 *
 * A new feature adds its contract file and exports it from the package index;
 * nothing here changes. The file must be reachable from the entry point, or its
 * methods silently drop out of the table.
 *
 * The web UI client, the server handler map and the mock implementation are all
 * type-checked against the merged table, so a misspelled method name, wrong
 * params or a wrong result type fails the build instead of the running app.
 */
export interface RpcContract {}

export type RpcMethod = keyof RpcContract
export type RpcParams<Method extends RpcMethod> = RpcContract[Method]['params']
export type RpcResult<Method extends RpcMethod> = RpcContract[Method]['result']

/** Params of one contract entry, for a plugin's own contract. */
export type RpcEntryParams<E> = E extends { params: infer P } ? P : never

/** Result of one contract entry, for a plugin's own contract. */
export type RpcEntryResult<E> = E extends { result: infer R } ? R : never

/** Handler map shape; each plugin contributes the methods it owns. */
export type RpcHandlers = {
  [K in RpcMethod]?: (params: RpcParams<K>) => RpcResult<K> | Promise<RpcResult<K>>
}

/**
 * The methods of contract `Contract`, implemented: every key is required, so a
 * missing handler fails the type check instead of the running app.
 */
export type RpcHandlersFor<Contract extends object> = {
  [K in keyof Contract]: (params: RpcEntryParams<Contract[K]>) => RpcEntryResult<Contract[K]> | Promise<RpcEntryResult<Contract[K]>>
}
