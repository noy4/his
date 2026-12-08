import { signal } from '@preact/signals-react'
import type { GithubStats, GithubVisitKind, StatsParams } from '@his/core'
import type { RpcCall } from '@/lib/rpc-transport'
import { INSIGHTS_PAGE_SIZE, InsightsModel } from '@/lib/insights/insights.model'
import { githubApi } from './api'

export type GithubFilter = { owner: string; repo?: string } | null

export class GithubModel extends InsightsModel<GithubStats> {
  readonly #api: ReturnType<typeof githubApi>
  readonly filter = signal<GithubFilter>(null)
  readonly kind = signal<GithubVisitKind>('repo')
  readonly view = signal('card')

  constructor(rpc: RpcCall) {
    super()
    this.#api = githubApi(rpc)
  }

  setFilter(next: GithubFilter): void {
    this.filter.value = next
    this.loadVisits()
  }

  setKind(next: GithubVisitKind): void {
    if (this.kind.value === next) return
    this.kind.value = next
    this.loadVisits()
  }

  setView(next: string): void {
    this.view.value = next
  }

  protected fetchStats(scope: StatsParams): Promise<GithubStats> {
    return this.#api.stats(scope)
  }

  protected fetchPage(scope: StatsParams, cursor: string | undefined) {
    const f = this.filter.value
    return this.#api.search({
      ...scope,
      owner: f?.owner,
      repo: f?.repo,
      kind: this.kind.value,
      cursor,
      limit: INSIGHTS_PAGE_SIZE,
    })
  }
}
