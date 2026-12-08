import type { IconComponent } from '@/components/icons'
import type { RpcEntryParams, RpcEntryResult } from '@his/core'
import type { RpcCall } from '@/lib/rpc-call'
import type { ReactNode } from 'react'

export interface ViewContext {
  rpc: RpcCall
}

/**
 * RPC mocks one view plugin provides: every method of its own contract, all
 * required and nothing extra. Omitting the generic means it mocks none.
 */
export type PluginMock<Contract extends object = {}> = {
  [K in keyof Contract]: (params: RpcEntryParams<Contract[K]>) => Promise<RpcEntryResult<Contract[K]>>
}

export interface ViewPlugin<Contract extends object = {}> {
  name: string
  label: string
  icon: IconComponent
  // nav group; groups render in first-seen order, omitted means 'tools'
  category?: 'main' | 'tools' | 'config'
  View: (props: { app: ViewContext }) => ReactNode
  mock?: PluginMock<Contract>
}
