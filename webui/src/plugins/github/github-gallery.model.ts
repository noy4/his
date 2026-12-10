import { batch, signal } from '@preact/signals-react'
import type { HistoryItem, SearchPage } from '@his/core'
import { DialogModel } from '@/lib/dialog.model'

export class GithubGalleryModel {
  readonly status = signal<'loading' | 'ready' | 'error' | null>(null)
  readonly items = signal<HistoryItem[]>([])
  readonly dialog = new DialogModel({
    onOpen: () => { this.#load() },
    onClose: () => { this.#cancel() },
  })
  readonly #fetchPages: () => (cursor?: string) => Promise<SearchPage>
  #generation = 0

  constructor({ fetchPages }: { fetchPages: () => (cursor?: string) => Promise<SearchPage> }) {
    this.#fetchPages = fetchPages
  }

  subscribe(): () => void { return this.dialog.subscribe() }

  #cancel(): void {
    this.#generation++
    batch(() => {
      this.status.value = null
      this.items.value = []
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
