import { batch, computed, effect, signal } from '@preact/signals-react'
import dayjs from 'dayjs'
import type { HistoryItem, SearchPage } from '@his/core'
import type { PeriodModel } from '@/lib/period/period.model'
import { YoutubeWallModel } from './youtube-wall.model'

type GalleryStatus = 'loading' | 'ready' | 'error' | 'draw-error'
type GalleryPage = (cursor?: string) => Promise<SearchPage>
interface YoutubeGalleryOptions {
  fetchPages: () => GalleryPage
  period: PeriodModel
}

export class YoutubeGalleryModel {
  readonly grouped = signal(false)
  readonly availableOnly = signal(true)
  readonly status = signal<GalleryStatus | null>(null)
  readonly items = signal<HistoryItem[]>([])
  readonly periodLabel = computed(() => {
    const mode = this.#period.mode.value
    if (mode === 'month') return dayjs(this.#period.monthKey.value).format('MMM YYYY')
    if (mode === 'year') return this.#period.yearKey.value
    return 'All time'
  })
  readonly wall: YoutubeWallModel
  readonly #fetchPages: () => GalleryPage
  readonly #period: PeriodModel
  #request: AbortController | null = null

  constructor({ fetchPages, period }: YoutubeGalleryOptions) {
    this.#fetchPages = fetchPages
    this.#period = period
    this.wall = new YoutubeWallModel(this, period)
  }

  toggleGrouped = (): void => {
    this.grouped.value = !this.grouped.value
  }

  toggleAvailable = (): void => {
    this.availableOnly.value = !this.availableOnly.value
  }

  subscribe(): () => void {
    const disposers = [
      effect(() => { this.#load() }),
      this.wall.subscribe(),
    ]
    return () => {
      disposers.reverse().forEach((fn) => fn())
      this.#cancel()
    }
  }

  #cancel(): void {
    this.#request?.abort()
    this.#request = null
    batch(() => {
      this.status.value = null
      this.items.value = []
    })
  }

  async #load(): Promise<void> {
    const fetchPage = this.#fetchPages()
    this.#request?.abort()
    const request = new AbortController()
    this.#request = request
    batch(() => {
      this.status.value = 'loading'
      this.items.value = []
    })

    try {
      const items = await this.#fetchItems(request.signal, fetchPage)
      if (request.signal.aborted) return
      batch(() => {
        this.status.value = 'ready'
        this.items.value = items.sort((a, b) => a.lastVisit - b.lastVisit)
      })
    } catch {
      if (!request.signal.aborted) this.status.value = 'error'
    } finally {
      if (this.#request === request) this.#request = null
    }
  }

  async #fetchItems(signal: AbortSignal, fetchPage: GalleryPage): Promise<HistoryItem[]> {
    const items: HistoryItem[] = []
    let cursor: string | undefined

    while (true) {
      signal.throwIfAborted()
      const page = await fetchPage(cursor)
      items.push(...page.items)
      if (page.nextCursor === null) break
      cursor = page.nextCursor
    }

    signal.throwIfAborted()
    return items
  }
}
