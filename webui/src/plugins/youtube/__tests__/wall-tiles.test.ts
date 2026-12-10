import { afterEach, expect, test, vi } from 'vitest'
import { fillFlatWall, fillGroupedWall } from '../wall-tiles'
import { flatWallLayout as makeFlatLayout } from '../thumb-wall-image'
import { groupedWallLayout as makeGroupedLayout } from '../wall-groups'

function flatWallLayout(...args: Parameters<typeof makeFlatLayout>) {
  const layout = makeFlatLayout(...args)
  if (!layout) throw new Error('Expected a flat layout')
  return layout
}

function groupedWallLayout(...args: Parameters<typeof makeGroupedLayout>) {
  const layout = makeGroupedLayout(...args)
  if (!layout) throw new Error('Expected a grouped layout')
  return layout
}

vi.mock('@his/core', () => ({ parseYoutubeUrl: (url: string) => ({ id: url }) }))
afterEach(() => vi.unstubAllGlobals())

const period = { mode: 'month', year: '2026', month: '2026-12' } as const
const items = [{ url: 'first' }, { url: 'missing' }, { url: 'last' }] as Parameters<typeof fillFlatWall>[1]

function setup() {
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }))
  const context = { fillRect: vi.fn(), fillText: vi.fn(), drawImage: vi.fn() }
  const canvas = { width: 100, height: 100, getContext: () => context } as unknown as HTMLCanvasElement
  return { canvas, context }
}

function run(kind: 'flat' | 'grouped', canvas: HTMLCanvasElement, availableOnly: boolean, signal: AbortSignal) {
  const options = { title: '', signal, availableOnly }
  if (kind === 'flat') return fillFlatWall(canvas, items, flatWallLayout(items.length), options)
  const layout = groupedWallLayout([{ label: '1', items: items.slice(0, 2) }, { label: '2', items: items.slice(2) }], period)
  return fillGroupedWall(canvas, layout, options)
}

test.each(['flat', 'grouped'] as const)('%s draws missing cells only after failure when filter is off', async (kind) => {
  const { canvas, context } = setup()
  let finish!: (value: { ok: boolean }) => void
  vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { finish = resolve })))
  const result = kind === 'flat'
    ? fillFlatWall(canvas, items.slice(0, 1), flatWallLayout(1), { title: '', signal: new AbortController().signal })
    : fillGroupedWall(canvas, groupedWallLayout([{ label: '1', items: items.slice(0, 1) }], period), { title: '', signal: new AbortController().signal })
  expect(context.fillRect).toHaveBeenCalledTimes(1)
  finish({ ok: false })
  expect(await result).toBe(0)
  expect(context.fillRect).toHaveBeenCalledTimes(2)
})

test.each(['flat', 'grouped'] as const)('%s handles successful and missing thumbnails with and without filtering', async (kind) => {
  for (const availableOnly of [false, true]) {
    const { canvas, context } = setup()
    const bitmap = { width: 100, height: 100, close: vi.fn() }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: !url.includes('/missing/'), blob: async () => ({}) })))
    vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
    expect(await run(kind, canvas, availableOnly, new AbortController().signal)).toBe(2)
    expect(context.drawImage).toHaveBeenCalledTimes(2)
    expect(context.fillRect).toHaveBeenCalledTimes(availableOnly ? 1 : 2)
    expect(bitmap.close).toHaveBeenCalledTimes(2)
    if (kind === 'flat') {
      const layout = flatWallLayout(items.length)
      const slot = availableOnly ? 1 : 2
      expect(context.drawImage.mock.calls[1].slice(5, 7)).toEqual([
        layout.frame.pad + (slot % layout.cols) * (layout.tileW + layout.gap),
        layout.frame.pad + layout.frame.titleH + Math.floor(slot / layout.cols) * (layout.tileH + layout.gap),
      ])
    } else {
      const layout = groupedWallLayout([{ label: '1', items: items.slice(0, 2) }, { label: '2', items: items.slice(2) }], period)
      expect(context.drawImage.mock.calls.map((call) => call[5])).toEqual(layout.blocks.map((block) => block.x))
    }
  }
})

test.each(['flat', 'grouped'] as const)('%s does not draw after abort and closes the bitmap', async (kind) => {
  const { canvas, context } = setup()
  let finish!: (value: { ok: boolean; blob: () => Promise<object> }) => void
  const bitmap = { width: 100, height: 100, close: vi.fn() }
  vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { finish = resolve })))
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
  const controller = new AbortController()
  const one = items.slice(0, 1)
  const options = { title: '', signal: controller.signal }
  const result = kind === 'flat' ? fillFlatWall(canvas, one, flatWallLayout(1), options)
    : fillGroupedWall(canvas, groupedWallLayout([{ label: '1', items: one }], period), options)
  controller.abort()
  finish({ ok: true, blob: async () => ({}) })
  expect(await result).toBe(0)
  expect(context.drawImage).not.toHaveBeenCalled()
  expect(context.fillRect).toHaveBeenCalledTimes(1)
  expect(bitmap.close).toHaveBeenCalledOnce()
})

test.each(['flat', 'grouped'] as const)('%s propagates unexpected drawing errors', async (kind) => {
  const { canvas, context } = setup()
  const bitmap = { width: 100, height: 100, close: vi.fn() }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => ({}) })))
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
  context.drawImage.mockImplementation(() => { throw new Error('draw failed') })
  await expect(run(kind, canvas, true, new AbortController().signal)).rejects.toThrow('draw failed')
  expect(bitmap.close).toHaveBeenCalled()
})

test('filtered grouped thumbnails pack within their own group', async () => {
  const { canvas, context } = setup()
  const bitmap = { width: 100, height: 100, close: vi.fn() }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: !url.includes('/missing/'), blob: async () => ({}) })))
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
  const layout = groupedWallLayout([{ label: '1', items }, { label: '2', items: items.slice(0, 1) }], period)
  expect(await fillGroupedWall(canvas, layout, { title: '', signal: new AbortController().signal, availableOnly: true })).toBe(3)
  expect(context.drawImage.mock.calls.map((call) => call.slice(5, 7))).toEqual([
    [layout.blocks[0].x, layout.blocks[0].y + layout.labelH],
    [layout.blocks[0].x + layout.tileW + layout.gap, layout.blocks[0].y + layout.labelH],
    [layout.blocks[1].x, layout.blocks[1].y + layout.labelH],
  ])
})

test.each(['flat', 'grouped'] as const)('%s keeps filtered tiles in item order when requests finish out of order', async (kind) => {
  const { canvas } = setup()
  const first = Promise.withResolvers<{ ok: boolean; blob: () => Promise<object> }>()
  vi.stubGlobal('fetch', vi.fn((url: string) => url.includes('/first/')
    ? first.promise
    : Promise.resolve({ ok: !url.includes('/missing/'), blob: async () => ({}) })))
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 100, height: 100, close: vi.fn() })))
  const onTile = vi.fn()
  const options = { title: '', signal: new AbortController().signal, availableOnly: true, onTile }
  const result = kind === 'flat'
    ? fillFlatWall(canvas, items, flatWallLayout(items.length), options)
    : fillGroupedWall(canvas, groupedWallLayout([{ label: '1', items }], period), options)
  await Promise.resolve()
  first.resolve({ ok: true, blob: async () => ({}) })
  expect(await result).toBe(2)
  expect(onTile.mock.calls.map(([tile]) => tile.url)).toEqual([
    'https://www.youtube.com/watch?v=first',
    'https://www.youtube.com/watch?v=last',
  ])
})

test.each(['flat', 'grouped'] as const)('%s limits concurrent requests and stops on abort', async (kind) => {
  const { canvas, context } = setup()
  const pending: ((response: { ok: boolean }) => void)[] = []
  const fetchMock = vi.fn(() => new Promise<{ ok: boolean }>((resolve) => pending.push(resolve)))
  vi.stubGlobal('fetch', fetchMock)
  const many = Array.from({ length: 12 }, (_, index) => ({ url: `video${index}` })) as typeof items
  const controller = new AbortController()
  const options = { title: '', signal: controller.signal }
  const result = kind === 'flat'
    ? fillFlatWall(canvas, many, flatWallLayout(many.length), options)
    : fillGroupedWall(canvas, groupedWallLayout([{ label: '1', items: many }], period), options)
  expect(fetchMock).toHaveBeenCalledTimes(8)
  controller.abort()
  pending.forEach((finish) => finish({ ok: false }))
  expect(await result).toBe(0)
  expect(fetchMock).toHaveBeenCalledTimes(8)
  expect(context.fillRect).toHaveBeenCalledTimes(1)
})

test.each(['flat', 'grouped'] as const)('%s reports actual tile links after drawing, including missing tiles only when visible', async (kind) => {
  const { canvas, context } = setup()
  const bitmap = { width: 100, height: 100, close: vi.fn() }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: !url.includes('/missing/'), blob: async () => ({}) })))
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bitmap))
  for (const availableOnly of [true, false]) {
    const onTile = vi.fn()
    context.drawImage.mockClear()
    const opts = { title: '', signal: new AbortController().signal, availableOnly, onTile }
    if (kind === 'flat') await fillFlatWall(canvas, items, flatWallLayout(items.length), opts)
    else await fillGroupedWall(canvas, groupedWallLayout([{ label: '1', items }], period), opts)
    expect(onTile).toHaveBeenCalledTimes(availableOnly ? 2 : 3)
    const links = onTile.mock.calls.map(([tile]) => tile)
    expect(links.map((tile) => tile.url).sort()).toEqual((availableOnly ? ['first', 'last'] : ['first', 'last', 'missing']).map((id) => `https://www.youtube.com/watch?v=${id}`))
    const drawnLinks = links.filter((tile) => !tile.url.endsWith('missing'))
    expect(drawnLinks.map((tile) => [tile.x, tile.y])).toEqual(context.drawImage.mock.calls.map((call) => call.slice(5, 7)))
  }
})
