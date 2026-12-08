import assert from 'node:assert/strict'
import type { RpcCall } from '@/lib/rpc-transport'

type Handler = (params?: any) => Promise<unknown>

// minimal RpcCall stub: answers the listed methods and fails on anything else
export function rpcOf(handlers: Record<string, Handler>): RpcCall
export function rpcOf(method: string, handler: Handler): RpcCall
export function rpcOf(arg: string | Record<string, Handler>, handler?: Handler): RpcCall {
  const handlers = typeof arg === 'string' ? { [arg]: handler } : arg
  return async <R>(method: string, params?: unknown): Promise<R> => {
    const fn = handlers[method]
    assert.ok(fn, `unexpected rpc: ${method}`)
    return await fn(params) as R
  }
}
