import type { RpcCall } from '@/lib/rpc-call'

type Handler = (params?: any) => Promise<unknown>

// minimal RpcCall stub: answers the listed methods and fails on anything else
export function rpcOf(handlers: Record<string, Handler>): RpcCall
export function rpcOf(method: string, handler: Handler): RpcCall
export function rpcOf(arg: string | Record<string, Handler>, handler?: Handler): RpcCall {
  const handlers = typeof arg === 'string' ? { [arg]: handler } : arg
  return async <R>(method: string, params?: unknown): Promise<R> => {
    const fn = handlers[method]
    if (fn === undefined) throw new Error(`unexpected rpc: ${method}`)
    return await fn(params) as R
  }
}
