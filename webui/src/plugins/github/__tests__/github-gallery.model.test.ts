import { expect, test, vi } from 'vitest'
import type { HistoryItem, SearchPage } from '@his/core'
import { GithubGalleryModel } from '../github-gallery.model'

test('loads all pages and ignores an unfinished request after closing', async () => {
  const first = { id: 1 } as HistoryItem
  const second = { id: 2 } as HistoryItem
  const pending = Promise.withResolvers<SearchPage>()
  const fetchPage = vi.fn()
    .mockResolvedValueOnce({ items: [first], nextCursor: 'next' })
    .mockReturnValueOnce(pending.promise)
  const gallery = new GithubGalleryModel({ fetchPages: () => fetchPage })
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
