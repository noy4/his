import { batch, computed, effect, signal, untracked } from '@preact/signals-react'
import dayjs from 'dayjs'
import type { HistoryItem, SearchPage } from '@his/core'
import type { PeriodModel } from '@/lib/period/period.model'
import { YoutubeWallModel } from './youtube-wall.model'

type GalleryStatus = 'loading' | 'ready' | 'error' | 'draw-error'
type GalleryPage = (cursor?: string) => Promise<SearchPage>
interface YoutubeGalleryOptions {
  fetchPage: GalleryPage
  period: PeriodModel
}

export class YoutubeGalleryModel {
  readonly isOpen = signal(false)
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
  readonly #fetchPage: GalleryPage
  readonly #period: PeriodModel
  readonly #dialog = signal<HTMLDialogElement | null>(null)
  #request: AbortController | null = null

  constructor({ fetchPage, period }: YoutubeGalleryOptions) {
    this.#fetchPage = fetchPage
    this.#period = period
    this.wall = new YoutubeWallModel(this, period)
  }

  attach = (dialog: HTMLDialogElement | null): void => {
    this.#dialog.value = dialog
  }

  toggleGrouped = (): void => {
    this.grouped.value = !this.grouped.value
  }

  toggleAvailable = (): void => {
    this.availableOnly.value = !this.availableOnly.value
  }

  subscribe(): () => void {
    const disposers = [
      this.#syncDialog(),
      this.wall.subscribe(),
    ]
    return () => {
      disposers.reverse().forEach((fn) => fn())
      const dialog = this.#dialog.value
      if (dialog?.open) dialog.close()
      this.close()
    }
  }

  #syncDialog(): () => void {
    return effect(() => {
      const dialog = this.#dialog.value
      const open = this.isOpen.value
      if (!dialog) return

      if (!open) {
        if (dialog.open) dialog.close()
        return
      }

      if (!dialog.open) dialog.showModal()
      untracked(() => { this.#load() })
    })
  }

  open = (): void => {
    if (this.isOpen.value) return
    this.isOpen.value = true
  }

  close = (): void => {
    this.isOpen.value = false
    this.#cancel()
  }

  handleClose = (): void => {
    const dialog = this.#dialog.value
    if (!dialog || dialog.open) return
    if (!this.isOpen.value) return
    this.close()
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
    this.#request?.abort()
    const request = new AbortController()
    this.#request = request
    batch(() => {
      this.status.value = 'loading'
      this.items.value = []
    })

    try {
      const items = await this.#fetchItems(request.signal)
      if (request.signal.aborted) return
      batch(() => {
        this.status.value = 'ready'
        this.items.value = items
      })
    } catch {
      if (!request.signal.aborted) this.status.value = 'error'
    } finally {
      if (this.#request === request) this.#request = null
    }
  }

  async #fetchItems(signal: AbortSignal): Promise<HistoryItem[]> {
    const items: HistoryItem[] = []
    let cursor: string | undefined

    while (true) {
      signal.throwIfAborted()
      const page = await this.#fetchPage(cursor)
      items.push(...page.items)
      if (page.nextCursor === null) break
      cursor = page.nextCursor
    }

    signal.throwIfAborted()
    return items
  }
}
