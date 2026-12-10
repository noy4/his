import { batch } from '@preact/signals-react'
import { expect, test, vi, beforeEach } from 'vitest'
import { PeriodModel } from '@/lib/period/period.model'
import { YoutubeGalleryModel } from '../youtube-gallery.model'
import { fillFlatWall, fillGroupedWall } from '../wall-tiles'

vi.mock('../wall-tiles', () => ({ fillFlatWall: vi.fn(), fillGroupedWall: vi.fn() }))

beforeEach(() => vi.resetAllMocks())

function deferred() {
  return Promise.withResolvers<number>()
}

function setup() {
  const model = new YoutubeGalleryModel({ period: new PeriodModel({ onChange: () => {} }), fetchPages: () => () => new Promise(() => {}) })
  const dispose = model.subscribe()
  model.wall.attachCanvas({ width: 0, height: 0 } as HTMLCanvasElement)
  batch(() => {
    model.status.value = 'ready'
    model.items.value = [{ url: 'https://www.youtube.com/watch?v=abc', lastVisit: Date.now() }] as typeof model.items.value
  })
  return { model, dispose }
}

test('filtered saving waits for successful drawing', async () => {
  const fill = deferred()
  vi.mocked(fillFlatWall).mockReturnValue(fill.promise)
  const { model, dispose } = setup()
  expect(model.wall.canSave.value).toBe(false)
  fill.resolve(1)
  await fill.promise
  expect(model.wall.canSave.value).toBe(true)
  dispose()
})

test('unfiltered drawing can be saved while in progress, but not after drawing fails', async () => {
  const fill = deferred()
  vi.mocked(fillFlatWall).mockReturnValue(fill.promise)
  const { model, dispose } = setup()
  model.toggleAvailable()
  expect(model.wall.canSave.value).toBe(true)
  fill.reject(new Error('draw failed'))
  await fill.promise.catch(() => {})
  expect(model.status.value).toBe('draw-error')
  expect(model.wall.canSave.value).toBe(false)
  dispose()
})

test('switching modes aborts the old drawing and ignores its completion', async () => {
  const oldFill = deferred()
  const newFill = deferred()
  vi.mocked(fillFlatWall).mockReturnValue(oldFill.promise)
  vi.mocked(fillGroupedWall).mockReturnValue(newFill.promise)
  const { model, dispose } = setup()
  const signal = vi.mocked(fillFlatWall).mock.calls[0][3].signal
  model.toggleGrouped()
  expect(signal.aborted).toBe(true)
  oldFill.resolve(1)
  await oldFill.promise
  expect(model.wall.canSave.value).toBe(false)
  newFill.resolve(1)
  await newFill.promise
  expect(model.wall.canSave.value).toBe(true)
  dispose()
})

test('unsubscribing aborts an active drawing and ignores its failure', async () => {
  const fill = deferred()
  vi.mocked(fillFlatWall).mockReturnValue(fill.promise)
  const { model, dispose } = setup()
  const signal = vi.mocked(fillFlatWall).mock.calls[0][3].signal
  dispose()
  expect(signal.aborted).toBe(true)
  fill.reject(new Error('late failure'))
  await fill.promise.catch(() => {})
  expect(model.status.value).toBe(null)
  expect(model.wall.canSave.value).toBe(false)
})

test('unsubscribing ignores an in-flight video list', async () => {
  const pending = Promise.withResolvers<{ items: []; nextCursor: null }>()
  const model = new YoutubeGalleryModel({ period: new PeriodModel({ onChange: () => {} }), fetchPages: () => () => pending.promise })
  const dispose = model.subscribe()
  expect(model.status.value).toBe('loading')
  dispose()
  pending.resolve({ items: [], nextCursor: null })
  await pending.promise
  await Promise.resolve()
  expect(model.status.value).toBe(null)
  expect(model.items.value).toEqual([])
})

test('changing the period reloads and ignores stale results', async () => {
  const period = new PeriodModel({ onChange: () => {} })
  const pending = Promise.withResolvers<{ items: []; nextCursor: null }>()
  const fetchPage = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue({ items: [], nextCursor: null })
  const model = new YoutubeGalleryModel({ period, fetchPages: () => {
    const scope = period.scope
    return (cursor) => fetchPage(cursor, scope)
  } })
  const dispose = model.subscribe()
  period.shiftMonth(-1)
  await Promise.resolve()
  await Promise.resolve()
  expect(fetchPage).toHaveBeenCalledTimes(2)
  expect(model.status.value).toBe('ready')
  pending.resolve({ items: [], nextCursor: null })
  await pending.promise
  await Promise.resolve()
  expect(model.status.value).toBe('ready')
  dispose()
})

test('orders loaded videos by oldest visit first', async () => {
  const items = [{ lastVisit: 30 }, { lastVisit: 10 }, { lastVisit: 20 }] as YoutubeGalleryModel['items']['value']
  const model = new YoutubeGalleryModel({
    period: new PeriodModel({ onChange: () => {} }),
    fetchPages: () => async () => ({ items, nextCursor: null }),
  })
  const dispose = model.subscribe()
  await vi.waitFor(() => expect(model.status.value).toBe('ready'))
  expect(model.items.value.map((item) => item.lastVisit)).toEqual([10, 20, 30])
  dispose()
})
