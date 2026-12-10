import { batch } from '@preact/signals-react'
import { expect, test, vi, beforeEach } from 'vitest'
import { PeriodModel } from '@/lib/period/period.model'
import { YoutubeGalleryModel } from './youtube-gallery.model'
import { fillFlatWall, fillGroupedWall } from './wall-tiles'

vi.mock('./wall-tiles', () => ({ fillFlatWall: vi.fn(), fillGroupedWall: vi.fn() }))

beforeEach(() => vi.resetAllMocks())

function deferred() {
  return Promise.withResolvers<number>()
}

function setup() {
  const model = new YoutubeGalleryModel({ period: new PeriodModel({ onChange: () => {} }), fetchPage: vi.fn() })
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

test('closing aborts an active drawing and ignores its failure', async () => {
  const fill = deferred()
  vi.mocked(fillFlatWall).mockReturnValue(fill.promise)
  const { model, dispose } = setup()
  const signal = vi.mocked(fillFlatWall).mock.calls[0][3].signal
  model.close()
  expect(signal.aborted).toBe(true)
  fill.reject(new Error('late failure'))
  await fill.promise.catch(() => {})
  expect(model.status.value).toBe(null)
  expect(model.wall.canSave.value).toBe(false)
  dispose()
})
