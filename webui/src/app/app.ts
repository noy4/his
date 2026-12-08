import type { RpcCall } from '@/lib/rpc-transport'
import { signal } from '@preact/signals-react'
import { createRpc } from '@/app/api'

export class AppModel {
  readonly rpc: RpcCall
  readonly view = signal('dashboard')

  constructor(rpc = createRpc()) {
    this.rpc = rpc
  }

  setView(next: string): void {
    this.view.value = next
  }
}
