import { batch, computed, effect, signal, untracked } from '@preact/signals-react'
import type { HistoryItem, SearchPage } from '@his/core'
import { wallLayout } from './thumb-wall-image'
import { fillGalleryCanvas } from './wall-tiles'

type GalleryStatus = 'loading' | 'ready' | 'error'
type GalleryPage = (cursor?: string) => Promise<SearchPage>

interface YoutubeGalleryOptions {
  fetchPage: GalleryPage
}

export class YoutubeGalleryModel {
  readonly isOpen = signal(false)
  readonly status = signal<GalleryStatus | null>(null)
  readonly items = signal<HistoryItem[]>([])
  readonly layout = computed(() => {
    const count = this.items.value.length
    if (count === 0) return null

    try {
      return wallLayout(count)
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      return null
    }
  })
  readonly #fetchPage: GalleryPage
  readonly #canvas = signal<HTMLCanvasElement | null>(null)
  readonly #dialog = signal<HTMLDialogElement | null>(null)
  #request: AbortController | null = null

  constructor({ fetchPage }: YoutubeGalleryOptions) {
    this.#fetchPage = fetchPage
  }

  attach = (dialog: HTMLDialogElement | null): void => {
    this.#dialog.value = dialog
  }

  attachCanvas = (canvas: HTMLCanvasElement | null): void => {
    this.#canvas.value = canvas
  }

  subscribe(): () => void {
    const disposers = [
      this.#syncDialog(),
      this.#syncDrawing(),
    ]
    return () => {
      disposers.reverse().forEach((fn) => fn())
      const dialog = this.#dialog.peek()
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

  #syncDrawing(): () => void {
    return effect(() => {
      const canvas = this.#canvas.value
      if (!canvas) return

      const layout = this.layout.value
      const items = this.items.value
      if (!layout) return

      if (canvas.width !== layout.width) canvas.width = layout.width
      if (canvas.height !== layout.height) canvas.height = layout.height
      return fillGalleryCanvas(canvas, items, layout)
    })
  }

  open = (): void => {
    if (this.isOpen.peek()) return
    this.isOpen.value = true
  }

  close = (): void => {
    this.isOpen.value = false
    this.#cancel()
  }

  handleClose = (): void => {
    const dialog = this.#dialog.peek()
    if (!dialog || dialog.open) return
    if (!this.isOpen.peek()) return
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
