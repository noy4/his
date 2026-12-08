import { RpcTransport } from '@/lib/rpc-transport'
import type { RpcCall } from '@/lib/rpc-transport'
import { mockRpc } from './mock/client'

export function createRpc(): RpcCall {
  if (import.meta.env.VITE_USE_MOCK_API === 'true') return mockRpc

  const transport = new RpcTransport(rpcUrl())
  return <R>(name: string, params?: unknown) => transport.call<R>(name, params)
}

declare global {
  interface Window {
    // Set by the server on the entry HTML (server/src/app.ts)
    __HIS__?: { token: string }
  }
}

// /rpc URL for this page, carrying the injected token when present
function rpcUrl(): string {
  const base = `${location.origin.replace(/^http/, 'ws')}/rpc`
  const token = window.__HIS__?.token
  return token === undefined
    ? base
    : `${base}?token=${encodeURIComponent(token)}`
}
