import type { RpcCall } from '@/lib/rpc-call'
import { createRpc } from '@/app/api'
import { ViewRouteModel } from './view-route.model'

export const DEFAULT_VIEW = 'dashboard'

export interface AppModelOptions {
  /** view names the URL hash may select; anything else falls back to defaultView */
  views?: string[]
  /** view shown when the hash is empty or names an unknown view */
  defaultView?: string
  rpc?: RpcCall
}

export class AppModel {
  readonly rpc: RpcCall
  readonly route: ViewRouteModel

  constructor({
    views = [],
    defaultView = DEFAULT_VIEW,
    rpc = createRpc()
  }: AppModelOptions = {}) {
    this.rpc = rpc
    this.route = new ViewRouteModel({ views, defaultView })
  }

  subscribe(): () => void {
    return this.route.subscribe()
  }
}
