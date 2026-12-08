import { signal } from '@preact/signals-react'
import type { HistoryItem, YoutubeStats, YoutubeVisitKind } from '@his/core'
import type { RpcCall } from '@/lib/rpc-transport'
import { PeriodModel } from '@/lib/period/period.model'
import { SentinelModel } from '@/lib/sentinel/sentinel.model'
import { youtubeApi } from './api'

const PAGE = 30

export class YoutubeModel {
  readonly api: ReturnType<typeof youtubeApi>
  readonly period: PeriodModel
  readonly stats = signal<YoutubeStats | null>(null)
  readonly kind = signal<YoutubeVisitKind>('video')
  readonly visits = signal<HistoryItem[]>([])
  readonly nextCursor = signal<string | null>(null)
  readonly sentinel: SentinelModel
  readonly view = signal('card')
  readonly grouped = signal(true)
  #statsReq = 0
  #visitsReq = 0

  constructor(rpc: RpcCall) {
    this.api = youtubeApi(rpc)
    this.period = new PeriodModel({ onChange: () => this.reload() })
    this.sentinel = new SentinelModel({
      onLoad: () => this.loadMore(),
      ready: () => this.nextCursor.value !== null
        && this.visits.value.length > 0,
    })
  }

  subscribe(): () => void {
    this.reload()
    return this.sentinel.subscribe()
  }

  setKind(next: YoutubeVisitKind): void {
    if (this.kind.value === next) return
    this.kind.value = next
    this.loadVisits()
  }

  setView(next: string): void {
    this.view.value = next
  }

  setGrouped(next: boolean): void {
    this.grouped.value = next
  }

  loadMore(): void {
    this.loadVisits({ append: true })
  }

  async reload(): Promise<void> {
    const id = ++this.#statsReq
    const visits = this.loadVisits()
    const result = await this.api.stats({ month: this.period.month })
    if (id === this.#statsReq) this.stats.value = result
    await visits
  }

  async loadVisits({ append = false }: { append?: boolean } = {}): Promise<void> {
    const id = ++this.#visitsReq
    const cursor = append ? this.nextCursor.value ?? undefined : undefined
    if (append && !cursor) return
    const page = await this.api.search({
      month: this.period.month,
      kind: this.kind.value,
      cursor,
      limit: PAGE,
    })
    if (id !== this.#visitsReq) return
    this.visits.value = append ? [...this.visits.value, ...page.items] : page.items
    this.nextCursor.value = page.nextCursor
  }
}
