import { afterEach, expect, test, vi } from 'vitest'
import { fillFlatWall, fillGroupedWall } from './wall-tiles'
import { flatWallLayout } from './thumb-wall-image'
import { groupedWallLayout } from './wall-groups'

vi.mock('@his/core', () => ({ parseYoutubeUrl: (url: string) => ({ id: url }) }))

afterEach(() => vi.unstubAllGlobals())

test.each(['flat', 'grouped'] as const)('%s marks only failed thumbnails after loading', async (kind) => {
  let finish!: (response: { ok: boolean }) => void
  vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { finish = resolve })))
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
  const fillRect = vi.fn()
  const context = { fillRect, fillText: vi.fn() }
  const canvas = { width: 100, height: 100, getContext: () => context } as unknown as HTMLCanvasElement
  const items = [{ url: 'missing' }] as Parameters<typeof fillFlatWall>[1]
  const options = { title: '', signal: new AbortController().signal }
  const layout = kind === 'grouped' ? groupedWallLayout([{ label: '1', items }], { mode: 'month', year: '2026', month: '2026-12' }) : null
  const result = layout ? fillGroupedWall(canvas, layout, options) : fillFlatWall(canvas, items, flatWallLayout(1), options)
  expect(fillRect).toHaveBeenCalledTimes(1)
  finish({ ok: false })
  await result
  expect(fillRect).toHaveBeenCalledTimes(2)
})
