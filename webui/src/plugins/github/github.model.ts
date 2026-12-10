import { signal } from '@preact/signals-react'
import type { GithubStats, GithubVisitKind, StatsParams } from '@his/core'
import type { RpcCall } from '@/lib/rpc-call'
import { INSIGHTS_PAGE_SIZE, InsightsModel } from '@/lib/insights/insights.model'
import { githubApi } from './api'
import { GithubGalleryModel } from './github-gallery.model'

export type GithubFilter = { owner: string; repo?: string } | null

export class GithubModel extends InsightsModel<GithubStats> {
  readonly #api: ReturnType<typeof githubApi>
  readonly filter = signal<GithubFilter>(null)
  readonly kind = signal<GithubVisitKind>('repo')
  readonly view = signal('card')
  readonly gallery: GithubGalleryModel

  constructor(rpc: RpcCall) {
    super()
    this.#api = githubApi(rpc)
    this.gallery = new GithubGalleryModel({
      period: this.period,
      fetchPages: () => {
        const scope = this.period.scope
        const filter = this.filter.value
        return (cursor) => this.#api.search({
          ...scope,
          owner: filter?.owner,
          repo: filter?.repo,
          kind: 'repo',
          cursor,
          limit: 200,
        })
      },
    })
  }

  override subscribe(): () => void {
    const disposers = [
      super.subscribe(),
      this.gallery.subscribe(),
    ]
    return () => {
      disposers.reverse().forEach((fn) => fn())
    }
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
