import type { HistoryVisit, SearchParams } from '@/app/api'
import type { RpcCall } from '@/lib/rpc-call'
import { FilterModel } from '@/lib/signal/filter'
import { SentinelModel } from '@/lib/sentinel/sentinel.model'
import { batch, signal } from '@preact/signals-react'

const PAGE_SIZE = 60

export class VisitsModel {
  readonly filters = new FilterModel()
  readonly items = signal<HistoryVisit[]>([])
  readonly cursor = signal<string | null>(null)
  readonly loading = signal(false)
  readonly done = signal(false)
  readonly sentinel: SentinelModel
  readonly view = signal('list')
  #rpc: RpcCall
  #requestId = 0

  constructor(rpc: RpcCall) {
    this.#rpc = rpc
    this.sentinel = new SentinelModel({
      onLoad: () => this.loadMore(),
      ready: () => !this.done.value && this.items.value.length > 0,
    })
  }

  setView = (next: string): void => {
    this.view.value = next
  }

  subscribe(): () => void {
    const unsubs = [
      this.filters.subscribe(() => this.reload()),
      this.sentinel.subscribe(),
    ]
    return () => unsubs.forEach((unsub) => unsub())
  }

  reload(): Promise<void> {
    this.#requestId += 1
    return batch(() => {
      this.items.value = []
      this.cursor.value = null
      this.done.value = false
      this.loading.value = false
      return this.loadMore()
    })
  }

  async loadMore(): Promise<void> {
    if (this.loading.value || this.done.value) return
    const requestId = this.#requestId
    this.loading.value = true
    try {
      const params: SearchParams = {
        query: this.filters.query.value || undefined,
        from: this.filters.from.value ?? undefined,
        to: this.filters.to.value ?? undefined,
        cursor: this.cursor.value ?? undefined,
        limit: PAGE_SIZE,
      }
      const page = await this.#rpc('history.searchVisits', params)
      if (requestId !== this.#requestId) return
      batch(() => {
        const known = new Set(this.items.value.map((visit) => visit.id))
        this.items.value = [...this.items.value, ...page.items.filter((visit) => !known.has(visit.id))]
        this.cursor.value = page.nextCursor
        this.done.value = page.nextCursor === null
      })
    } finally {
      if (requestId === this.#requestId) this.loading.value = false
    }
  }
}
