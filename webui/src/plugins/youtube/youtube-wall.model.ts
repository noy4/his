import { computed, effect, signal } from '@preact/signals-react'
import type { PeriodModel } from '@/lib/period/period.model'
import type { YoutubeGalleryModel } from './youtube-gallery.model'
import { flatWallLayout, wallFormat, type WallLayout } from './thumb-wall-image'
import { periodGroups, groupedWallLayout, type GalleryPeriod, type GroupedWallLayout } from './wall-groups'
import { downloadCanvas, wallFileName } from './wall-export'
import { fillFlatWall, fillGroupedWall, type WallTile } from './wall-tiles'
import { videoCountLabel } from './youtube.labels'

type FillProgress = { drawn: number; running: boolean }

type GallerySheet =
  | { kind: 'flat'; layout: WallLayout }
  | { kind: 'grouped'; layout: GroupedWallLayout }

export class YoutubeWallModel {
  readonly #sheet = computed<GallerySheet | null>(() => {
    const items = this.#gallery.items.value
    if (items.length === 0) return null

    if (!this.#gallery.grouped.value) {
      const layout = flatWallLayout(items.length)
      return layout ? { kind: 'flat', layout } : null
    }
    const period = this.#periodSnapshot()
    const layout = groupedWallLayout(periodGroups(items, period), period)
    return layout ? { kind: 'grouped', layout } : null
  })

  readonly layout = computed(() => this.#sheet.value?.layout ?? null)
  readonly tiles = signal<WallTile[]>([])
  readonly #progress = signal<FillProgress>({ drawn: 0, running: false })
  readonly canSave = computed(() => {
    if (this.#gallery.status.value !== 'ready' || !this.#sheet.value) return false
    if (!this.#gallery.availableOnly.value) return true
    // Wait for the filtered sheet to finish before saving.
    const { drawn, running } = this.#progress.value
    return !running && drawn > 0
  })
  readonly #canvas = signal<HTMLCanvasElement | null>(null)

  readonly #gallery: YoutubeGalleryModel
  readonly #period: PeriodModel

  constructor(gallery: YoutubeGalleryModel, period: PeriodModel) {
    this.#gallery = gallery
    this.#period = period
  }

  #periodSnapshot(): GalleryPeriod {
    return {
      mode: this.#period.mode.value,
      month: this.#period.monthKey.value,
      year: this.#period.yearKey.value,
    }
  }

  attachCanvas = (canvas: HTMLCanvasElement | null): void => {
    this.#canvas.value = canvas
  }

  subscribe(): () => void {
    return this.#syncDrawing()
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

      const availableOnly = this.#gallery.availableOnly.value
      const count = this.#gallery.items.value.length
      const title = `${this.#gallery.periodLabel.value} ${videoCountLabel(count)}`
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
        : fillFlatWall(canvas, this.#gallery.items.value, sheet.layout, { availableOnly, title, signal: controller.signal, onTile })
      this.#progress.value = { drawn: 0, running: true }
      fill.then(
        (drawn) => {
          if (controller.signal.aborted) return
          this.#progress.value = { drawn, running: false }
        },
        () => {
          if (controller.signal.aborted) return
          controller.abort()
          this.#gallery.status.value = 'draw-error'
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
}
