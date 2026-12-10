import { signal } from '@preact/signals-react'
import type { StatsParams, YoutubeStats, YoutubeVisitKind } from '@his/core'
import type { RpcCall } from '@/lib/rpc-call'
import { INSIGHTS_PAGE_SIZE, InsightsModel } from '@/lib/insights/insights.model'
import { youtubeApi } from './api'
import { YoutubeGalleryModel } from './youtube-gallery.model'

const GALLERY_PAGE_SIZE = 200

export class YoutubeModel extends InsightsModel<YoutubeStats> {
  readonly #api: ReturnType<typeof youtubeApi>
  readonly kind = signal<YoutubeVisitKind>('video')
  readonly view = signal('card')
  readonly grouped = signal(true)
  readonly gallery: YoutubeGalleryModel

  constructor(rpc: RpcCall) {
    super()
    this.#api = youtubeApi(rpc)
    this.gallery = new YoutubeGalleryModel({
      fetchPages: () => {
        const scope = this.period.scope
        return (cursor) => this.#api.search({ ...scope, kind: 'video', cursor, limit: GALLERY_PAGE_SIZE })
      },
      period: this.period,
    })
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

  override subscribe(): () => void {
    const disposers = [
      super.subscribe(),
      this.gallery.subscribe(),
    ]
    return () => {
      disposers.reverse().forEach((fn) => fn())
    }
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
