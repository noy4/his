import { expect, test } from 'vitest'
import type { HistoryItem } from '@his/core'
import { galleryExportLayout, githubGalleryFileName, githubGalleryTitle } from '../github-gallery-export'
import type { GalleryEntry } from '../github-gallery-layout'

const period = { mode: 'month', month: '2026-11', year: '2026' } as const
const entries: GalleryEntry[] = [
  { item: { id: 1, lastVisit: new Date(2026, 10, 15).getTime() } as HistoryItem, owner: 'example', repo: 'one' },
  { item: { id: 2, lastVisit: new Date(2026, 10, 30).getTime() } as HistoryItem, owner: 'example', repo: 'two' },
]

test('export layouts retain each entry and fit within the image', () => {
  for (const grouped of [false, true]) {
    const layout = galleryExportLayout({ entries, period, grouped })!
    expect(layout.tiles.map(({ entry }) => entry)).toEqual(entries)
    for (const { rect } of layout.tiles) {
      expect(rect.x).toBeGreaterThan(0)
      expect(rect.y).toBeGreaterThan(0)
      expect(rect.x + rect.width).toBeLessThanOrEqual(layout.width)
      expect(rect.y + rect.height).toBeLessThanOrEqual(layout.height)
    }
  }
  expect(galleryExportLayout({ entries, period, grouped: true })?.labels.some((label) => label.text === '15 (1)')).toBe(true)
  expect(galleryExportLayout({ entries: [], period, grouped: false })).toBeNull()
})

test('names exported files by period and grouping', () => {
  expect(githubGalleryFileName({ period, grouped: false }, 'png')).toBe('his-github-2026-11.png')
  expect(githubGalleryFileName({ period: { ...period, mode: 'year' }, grouped: true }, 'jpg')).toBe('his-github-2026-grouped.jpg')
})

test('formats the title for each period and repository count', () => {
  expect(githubGalleryTitle(period, 1)).toBe('Nov 2026 (1 repo)')
  expect(githubGalleryTitle({ ...period, mode: 'year' }, 2)).toBe('2026 (2 repos)')
  expect(githubGalleryTitle({ ...period, mode: 'all' }, 2)).toBe('All time (2 repos)')
})
