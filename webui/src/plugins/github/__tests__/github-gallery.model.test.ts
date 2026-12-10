import { expect, test, vi } from 'vitest'
import type { HistoryItem, SearchPage } from '@his/core'
import { GithubGalleryModel } from '../github-gallery.model'
import * as galleryExport from '../github-gallery-export'
import { PeriodModel } from '@/lib/period/period.model'

test('loads all pages and ignores an unfinished request after closing', async () => {
  const first = { id: 1 } as HistoryItem
  const second = { id: 2 } as HistoryItem
  const pending = Promise.withResolvers<SearchPage>()
  const fetchPage = vi.fn()
    .mockResolvedValueOnce({ items: [first], nextCursor: 'next' })
    .mockReturnValueOnce(pending.promise)
  const gallery = new GithubGalleryModel({
    fetchPages: () => fetchPage,
    period: new PeriodModel({ onChange: () => { } }),
  })
  gallery.dialog.open()
  await Promise.resolve()
  expect(fetchPage).toHaveBeenCalledWith('next')
  pending.resolve({ items: [second], nextCursor: null })
  await pending.promise
  await Promise.resolve()
  expect(gallery.items.value).toEqual([first, second])
  expect(gallery.status.value).toBe('ready')
  gallery.dialog.close()
  const later = Promise.withResolvers<SearchPage>()
  fetchPage.mockReturnValueOnce(later.promise)
  gallery.dialog.open()
  gallery.dialog.close()
  later.resolve({ items: [first], nextCursor: null })
  await later.promise
  await Promise.resolve()
  expect(gallery.status.value).toBe(null)
  expect(gallery.items.value).toEqual([])
})

test('derives valid repository entries and updates layouts with the period', () => {
  const period = new PeriodModel({ onChange: () => {} })
  period.monthKey.value = '2026-11'
  period.yearKey.value = '2026'
  const gallery = new GithubGalleryModel({ fetchPages: () => async () => ({ items: [], nextCursor: null }), period })
  const item = { id: 1, url: 'https://github.com/Example/Repo', lastVisit: new Date(2026, 10, 15).getTime() } as HistoryItem
  const invalid = { id: 2, url: 'https://example.com/' } as HistoryItem
  gallery.items.value = [item, invalid]
  expect(gallery.entries.value).toEqual([{ item, owner: 'example', repo: 'repo' }])
  expect(gallery.layout.value?.cols).toBe(1)
  const day = gallery.groupedLayout.value?.blocks.find((block) => block.label === '15')
  expect(day?.tiles[0]?.entry.item).toBe(item)
  expect(day?.count).toBe(1)
  period.setMode('year')
  expect(gallery.groupedLayout.value?.blocks.find((block) => block.label === 'Nov')?.count).toBe(1)
  gallery.items.value = [invalid]
  expect(gallery.entries.value).toEqual([])
  expect(gallery.layout.value).toBeNull()
})

test('can save only when ready, with entries, and not already saving', async () => {
  const gallery = new GithubGalleryModel({
    fetchPages: () => async () => ({ items: [], nextCursor: null }),
    period: new PeriodModel({ onChange: () => {} }),
  })
  expect(gallery.canSave.value).toBe(false)
  gallery.status.value = 'ready'
  expect(gallery.canSave.value).toBe(false)
  gallery.items.value = [{ id: 1, url: 'https://github.com/example/repo', lastVisit: Date.now() } as HistoryItem]
  expect(gallery.canSave.value).toBe(true)
  gallery.saving.value = true
  expect(gallery.canSave.value).toBe(false)
  await gallery.save()
  expect(gallery.saving.value).toBe(true)
  gallery.saving.value = false
  gallery.grouped.value = true
  expect(gallery.canSave.value).toBe(true)
  gallery.status.value = 'error'
  expect(gallery.canSave.value).toBe(false)
})

test('clears save notices on close and ignores a late save result', async () => {
  const pending = Promise.withResolvers<boolean>()
  const exportSpy = vi.spyOn(galleryExport, 'exportGithubGallery').mockReturnValueOnce(pending.promise)
  try {
    const gallery = new GithubGalleryModel({
      fetchPages: () => async () => ({ items: [], nextCursor: null }),
      period: new PeriodModel({ onChange: () => {} }),
    })
    gallery.dialog.open()
    await Promise.resolve()
    gallery.items.value = [{ id: 1, url: 'https://github.com/example/repo', lastVisit: Date.now() } as HistoryItem]
    gallery.saveError.value = true
    gallery.missingAvatars.value = true
    gallery.dialog.close()
    expect(gallery.saveError.value).toBe(false)
    expect(gallery.missingAvatars.value).toBe(false)
    gallery.dialog.open()
    await Promise.resolve()
    gallery.items.value = [{ id: 1, url: 'https://github.com/example/repo', lastVisit: Date.now() } as HistoryItem]
    const saving = gallery.save()
    gallery.dialog.close()
    gallery.dialog.open()
    pending.resolve(true)
    await saving
    expect(gallery.missingAvatars.value).toBe(false)
  } finally {
    exportSpy.mockRestore()
  }
})
