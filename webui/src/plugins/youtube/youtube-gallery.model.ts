import { batch, computed, effect, signal, untracked } from '@preact/signals-react'
import dayjs from 'dayjs'
import type { HistoryItem, SearchPage } from '@his/core'
import { fmtNum } from '@/lib/format'
import type { PeriodModel } from '@/lib/period/period.model'
import { flatWallLayout, wallFormat, type WallLayout } from './thumb-wall-image'
import { periodGroups, groupedWallLayout, type GalleryPeriod, type GroupedWallLayout } from './wall-groups'
import { downloadCanvas, wallFileName } from './wall-export'
import { fillFlatWall, fillGroupedWall, type WallTile } from './wall-tiles'

type GalleryStatus = 'loading' | 'ready' | 'error' | 'draw-error'
type GalleryPage = (cursor?: string) => Promise<SearchPage>
type FillProgress = { drawn: number; running: boolean }

type GallerySheet =
  | { kind: 'flat'; layout: WallLayout }
  | { kind: 'grouped'; layout: GroupedWallLayout }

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
  readonly #sheet = computed<GallerySheet | null>(() => {
    const items = this.items.value
    if (items.length === 0) return null

    try {
      if (!this.grouped.value)
        return { kind: 'flat', layout: flatWallLayout(items.length) }
      const period = this.#periodSnapshot()
      return { kind: 'grouped', layout: groupedWallLayout(periodGroups(items, period), period) }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      return null
    }
  })

  readonly layout = computed(() => this.#sheet.value?.layout ?? null)
  readonly periodLabel = computed(() => {
    const mode = this.#period.mode.value
    if (mode === 'month') return dayjs(this.#period.monthKey.value).format('MMM YYYY')
    if (mode === 'year') return this.#period.yearKey.value
    return 'All time'
  })
  readonly tiles = signal<WallTile[]>([])
  readonly #progress = signal<FillProgress>({ drawn: 0, running: false })
  readonly canSave = computed(() => {
    if (this.status.value !== 'ready' || !this.#sheet.value) return false
    if (!this.availableOnly.value) return true
    // Wait for the filtered sheet to finish before saving.
    const { drawn, running } = this.#progress.value
    return !running && drawn > 0
  })
  readonly #fetchPage: GalleryPage
  readonly #period: PeriodModel
  readonly #canvas = signal<HTMLCanvasElement | null>(null)
  readonly #dialog = signal<HTMLDialogElement | null>(null)
  #request: AbortController | null = null

  constructor({ fetchPage, period }: YoutubeGalleryOptions) {
    this.#fetchPage = fetchPage
    this.#period = period
  }

  #periodSnapshot(): GalleryPeriod {
    return {
      mode: this.#period.mode.value,
      month: this.#period.monthKey.value,
      year: this.#period.yearKey.value,
    }
  }

  attach = (dialog: HTMLDialogElement | null): void => {
    this.#dialog.value = dialog
  }

  attachCanvas = (canvas: HTMLCanvasElement | null): void => {
    this.#canvas.value = canvas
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
      this.#syncDrawing(),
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

  #syncDrawing(): () => void {
    return effect(() => {
      const canvas = this.#canvas.value
      if (!canvas) return

      const sheet = this.#sheet.value
      if (!sheet) return

      const { width, height } = sheet.layout
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height

      const availableOnly = this.availableOnly.value
      const count = this.items.value.length
      const videos = count === 1 ? '1 video' : `${fmtNum(count)} videos`
      const title = `${this.periodLabel.value} · ${videos}`
      const controller = new AbortController()
      const tiles: WallTile[] = []
      let frame: number | null = null
      this.tiles.value = []
      const publish = () => {
        frame = null
        if (!controller.signal.aborted) this.tiles.value = [...tiles]
      }
      const onTile = (tile: WallTile) => {
        tiles.push(tile)
        if (frame === null) frame = requestAnimationFrame(publish)
      }
      const fill = sheet.kind === 'grouped'
        ? fillGroupedWall(canvas, sheet.layout, { availableOnly, title, signal: controller.signal, onTile })
        : fillFlatWall(canvas, this.items.value, sheet.layout, { availableOnly, title, signal: controller.signal, onTile })
      this.#progress.value = { drawn: 0, running: true }
      fill.then(
        (drawn) => {
          if (controller.signal.aborted) return
          this.#progress.value = { drawn, running: false }
        },
        () => {
          if (controller.signal.aborted) return
          controller.abort()
          this.status.value = 'draw-error'
        },
      )
      return () => {
        controller.abort()
        if (frame !== null) cancelAnimationFrame(frame)
        this.tiles.value = []
      }
    })
  }

  save = (): void => {
    if (!this.canSave.value) return
    const canvas = this.#canvas.value
    const sheet = this.#sheet.value
    if (!canvas || !sheet) return

    const format = wallFormat(sheet.layout)
    const name = wallFileName({
      period: this.#periodSnapshot(),
      grouped: sheet.kind === 'grouped',
      ext: format.ext,
    })
    downloadCanvas(canvas, name, format)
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
      this.#progress.value = { drawn: 0, running: false }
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
