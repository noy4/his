import { signal } from '@preact/signals-react'
import type { Stats } from '@/app/api'
import type { RpcCall } from '@/lib/rpc-transport'
import { PeriodModel } from '@/lib/period/period.model'

export class DashboardModel {
  readonly rpc: RpcCall
  readonly period: PeriodModel
  readonly stats = signal<Stats | null>(null)
  #request = 0
  #started = false

  constructor(rpc: RpcCall) {
    this.rpc = rpc
    this.period = new PeriodModel({ onChange: () => this.reload() })
  }

  subscribe(): void {
    if (!this.#started) {
      this.#started = true
      this.reload()
    }
  }

  async reload(): Promise<void> {
    const id = ++this.#request
    const result = await this.rpc<Stats>('history.stats', { month: this.period.month })
    if (id === this.#request) this.stats.value = result
  }
}
