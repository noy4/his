import { batch, computed, signal } from '@preact/signals-react'
import type { HistoryItem, SearchPage } from '@his/core'
import { DialogModel } from '@/lib/dialog.model'
import type { PeriodModel } from '@/lib/period/period.model'
import { galleryEntries, githubGalleryLayout, githubGroupedGalleryLayout } from './github-gallery-layout'
import { exportGithubGallery, githubGalleryTitle } from './github-gallery-export'

export class GithubGalleryModel {
  readonly status = signal<'loading' | 'ready' | 'error' | null>(null)
  readonly items = signal<HistoryItem[]>([])
  readonly grouped = signal(false)
  readonly saving = signal(false)
  readonly saveError = signal(false)
  readonly missingAvatars = signal(false)
  readonly entries = computed(() => galleryEntries(this.items.value))
  readonly sheetTitle = computed(() => githubGalleryTitle({
    mode: this.period.mode.value,
    month: this.period.monthKey.value,
    year: this.period.yearKey.value,
  }, this.entries.value.length))
  readonly layout = computed(() => this.entries.value.length ? githubGalleryLayout(this.entries.value.length) : null)
  readonly groupedLayout = computed(() => githubGroupedGalleryLayout(this.entries.value, {
    mode: this.period.mode.value,
    month: this.period.monthKey.value,
    year: this.period.yearKey.value,
  }))
  readonly canSave = computed(() => this.status.value === 'ready'
    && this.entries.value.length > 0
    && !this.saving.value
    && (!this.grouped.value || this.groupedLayout.value !== null))
  readonly period: PeriodModel
  readonly dialog = new DialogModel({
    onOpen: () => { this.#load() },
    onClose: () => { this.#cancel() },
  })
  readonly #fetchPages: () => (cursor?: string) => Promise<SearchPage>
  #generation = 0

  constructor({ fetchPages, period }: {
    fetchPages: () => (cursor?: string) => Promise<SearchPage>
    period: PeriodModel
  }) {
    this.#fetchPages = fetchPages
    this.period = period
  }

  toggleGrouped = (): void => { this.grouped.value = !this.grouped.value }

  save = async (): Promise<void> => {
    if (!this.canSave.value) return
    const generation = this.#generation
    this.saving.value = true
    this.saveError.value = false
    this.missingAvatars.value = false
    try {
      const missingAvatars = await exportGithubGallery({
        entries: this.entries.value,
        grouped: this.grouped.value,
        period: { mode: this.period.mode.value, month: this.period.monthKey.value, year: this.period.yearKey.value },
      })
      if (generation === this.#generation) this.missingAvatars.value = missingAvatars
    } catch {
      if (generation === this.#generation) this.saveError.value = true
    } finally {
      this.saving.value = false
    }
  }

  subscribe(): () => void { return this.dialog.subscribe() }

  #cancel(): void {
    this.#generation++
    batch(() => {
      this.status.value = null
      this.items.value = []
      this.saveError.value = false
      this.missingAvatars.value = false
    })
  }

  async #load(): Promise<void> {
    const generation = ++this.#generation
    const fetchPage = this.#fetchPages()
    batch(() => {
      this.status.value = 'loading'
      this.items.value = []
    })
    try {
      const items: HistoryItem[] = []
      let cursor: string | undefined
      do {
        const page = await fetchPage(cursor)
        if (generation !== this.#generation) return
        items.push(...page.items)
        cursor = page.nextCursor ?? undefined
      } while (cursor)
      batch(() => {
        this.items.value = items
        this.status.value = 'ready'
      })
    } catch {
      if (generation === this.#generation) this.status.value = 'error'
    }
  }
}
