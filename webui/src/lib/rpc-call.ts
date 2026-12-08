import type { RpcContract, RpcEntryParams, RpcEntryResult, RpcMethod } from '@his/core'

/** Params that may be omitted can be left out entirely at the call site. */
type RpcArgs<P> = undefined extends P ? [params?: P] : [params: P]

/**
 * Typed RPC client: the method name, its params and its result all come from the
 * shared contract, so a call is checked where `rpc` is used:
 *
 * ```ts
 * const stats = await rpc('youtube.stats', { year: '2026' })
 * const config = await rpc('settings.get')
 * ```
 *
 * A plugin can narrow the surface to its own contract with `RpcCall<Contract>`.
 */
export type RpcCall<Contract extends object = RpcContract> = <Method extends keyof Contract & RpcMethod>(
  method: Method,
  ...params: RpcArgs<RpcEntryParams<Contract[Method]>>
) => Promise<RpcEntryResult<Contract[Method]>>
