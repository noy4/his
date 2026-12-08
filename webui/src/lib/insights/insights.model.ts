import { signal } from '@preact/signals-react'
import type { HistoryItem, SearchPage, StatsParams } from '@his/core'
import { PeriodModel } from '@/lib/period/period.model'
import { SentinelModel } from '@/lib/sentinel/sentinel.model'

export const INSIGHTS_PAGE_SIZE = 30

/**
 * Shared state for the YouTube / GitHub / Keywords screens: period selection,
 * stats, and cursor-based visit paging. Subclasses only provide the RPC calls.
 */
export abstract class InsightsModel<S> {
  readonly period: PeriodModel
  readonly stats = signal<S | null>(null)
  readonly visits = signal<HistoryItem[]>([])
  readonly nextCursor = signal<string | null>(null)
  readonly sentinel: SentinelModel
  #statsReq = 0
  #visitsReq = 0

  constructor() {
    this.period = new PeriodModel({ onChange: () => this.reload() })
    this.sentinel = new SentinelModel({
      onLoad: () => this.loadMore(),
      ready: () => this.nextCursor.value !== null
        && this.visits.value.length > 0,
    })
  }

  protected abstract fetchStats(scope: StatsParams): Promise<S>
  protected abstract fetchPage(scope: StatsParams, cursor: string | undefined): Promise<SearchPage>

  subscribe(): () => void {
    this.reload()
    return this.sentinel.subscribe()
  }

  loadMore(): void {
    this.loadVisits({ append: true })
  }

  async reload(): Promise<void> {
    const id = ++this.#statsReq
    const visits = this.loadVisits()
    const result = await this.fetchStats(this.period.scope)
    if (id === this.#statsReq) this.stats.value = result
    await visits
  }

  async loadVisits({ append = false }: { append?: boolean } = {}): Promise<void> {
    const id = ++this.#visitsReq
    const cursor = append ? this.nextCursor.value ?? undefined : undefined
    if (append && !cursor) return
    const page = await this.fetchPage(this.period.scope, cursor)
    if (id !== this.#visitsReq) return
    this.visits.value = append ? [...this.visits.value, ...page.items] : page.items
    this.nextCursor.value = page.nextCursor
  }
}
