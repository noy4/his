import { signal } from '@preact/signals-react'
import type { StatsParams, YoutubeStats, YoutubeVisitKind } from '@his/core'
import type { RpcCall } from '@/lib/rpc-transport'
import { INSIGHTS_PAGE_SIZE, InsightsModel } from '@/lib/insights/insights.model'
import { youtubeApi } from './api'

export class YoutubeModel extends InsightsModel<YoutubeStats> {
  readonly #api: ReturnType<typeof youtubeApi>
  readonly kind = signal<YoutubeVisitKind>('video')
  readonly view = signal('card')
  readonly grouped = signal(true)

  constructor(rpc: RpcCall) {
    super()
    this.#api = youtubeApi(rpc)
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

  protected fetchStats(scope: StatsParams): Promise<YoutubeStats> {
    return this.#api.stats(scope)
  }

  protected fetchPage(scope: StatsParams, cursor: string | undefined) {
    return this.#api.search({
      ...scope,
      kind: this.kind.value,
      cursor,
      limit: INSIGHTS_PAGE_SIZE,
    })
  }
}
