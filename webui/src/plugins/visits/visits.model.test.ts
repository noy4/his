import { afterEach, describe, expect, it, vi } from 'vitest'
import { batch } from '@preact/signals-react'
import type { HistoryVisit, SearchParams, SearchVisitsPage } from '@/app/api'
import { rpcOf } from '@/testing/rpc'
import { flush } from '@/testing/flush'
import { UrlsModel } from '../urls/urls.model.ts'
import { VisitsModel } from './visits.model.ts'

function visit(id: number, visitTime = id): HistoryVisit {
  return { id, urlId: 1, url: 'https://example.com', title: 'Example', visitTime, transition: 'link', visitCount: 3 }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

// let pending rpc continuations and effects finish
afterEach(() => {
  vi.useRealTimers()
})

describe('VisitsModel', () => {
  it('keeps repeated URL visits across pages and their cumulative count', async () => {
    const calls: SearchParams[] = []
    const model = new VisitsModel(rpcOf('history.searchVisits', async (params) => {
      calls.push(params)
      return params.cursor
        ? { items: [visit(2), visit(1)], nextCursor: null }
        : { items: [visit(3)], nextCursor: 'next' }
    }))

    await model.reload()
    await model.loadMore()
    await model.loadMore()
    expect(model.items.value.map((item) => item.id)).toEqual([3, 2, 1])
    expect(model.items.value.map((item) => item.visitCount)).toEqual([3, 3, 3])
    expect(calls.length).toBe(2)
    expect(calls[1]?.cursor).toBe('next')
    expect(calls[0]?.limit).toBe(60)
    expect(model.done.value).toBe(true)
    expect(model.loading.value).toBe(false)
  })

  it('does not start another page request while one is pending', async () => {
    const response = deferred<SearchVisitsPage>()
    let calls = 0
    const model = new VisitsModel(rpcOf('history.searchVisits', () => {
      calls += 1
      return response.promise
    }))
    const pending = model.reload()
    await model.loadMore()
    expect(calls).toBe(1)
    response.resolve({ items: [visit(1)], nextCursor: null })
    await pending
    expect(model.items.value.length).toBe(1)
  })

  it('filters by query and visit range and ignores stale responses after a change', async () => {
    const initial = deferred<SearchVisitsPage>()
    const current = deferred<SearchVisitsPage>()
    const calls: SearchParams[] = []
    const model = new VisitsModel(rpcOf('history.searchVisits', (params) => {
      calls.push(params)
      return calls.length === 1 ? initial.promise : current.promise
    }))
    const state = model.filters
    const unsubscribe = model.subscribe()
    try {
      batch(() => {
        state.query.value = 'Example'
        state.from.value = 10
        state.to.value = 20
      })
      expect(calls.length).toBe(2)
      expect(calls[1]).toEqual({ query: 'Example', from: 10, to: 20, cursor: undefined, limit: 60 })
      initial.resolve({ items: [visit(100)], nextCursor: 'old' })
      await initial.promise
      expect(model.items.value.length).toBe(0)
      expect(model.loading.value).toBe(true)
      current.resolve({ items: [visit(2, 15)], nextCursor: null })
      await current.promise
      await flush()
      expect(model.items.value.map((item) => item.id)).toEqual([2])
      expect(model.done.value).toBe(true)
    } finally {
      unsubscribe()
    }
  })

  it('retains loaded visits on resubscription but reloads when filters changed while unsubscribed', async () => {
    let calls = 0
    const model = new VisitsModel(rpcOf('history.searchVisits', async () => {
      calls += 1
      return { items: [visit(calls)], nextCursor: null }
    }))
    const state = model.filters
    let unsubscribe = model.subscribe()
    await flush()
    unsubscribe()
    unsubscribe = model.subscribe()
    expect(calls).toBe(1)
    unsubscribe()
    state.query.value = 'new'
    unsubscribe = model.subscribe()
    try {
      await flush()
      expect(calls).toBe(2)
      expect(model.items.value.map((item) => item.id)).toEqual([2])
    } finally {
      unsubscribe()
    }
  })

  it('clears loading after a failed request and allows retry', async () => {
    let calls = 0
    const model = new VisitsModel(rpcOf('history.searchVisits', async () => {
      if (++calls === 1) throw new Error('offline')
      return { items: [], nextCursor: null }
    }))
    await expect(model.reload()).rejects.toThrow(/offline/)
    expect(model.loading.value).toBe(false)
    await model.loadMore()
    expect(model.done.value).toBe(true)
  })

  it('reobserves a visible sentinel after each page and stops at the final page', async () => {
    const original = globalThis.IntersectionObserver
    const observers: FakeObserver[] = []
    class FakeObserver {
      disconnected = false
      callback: IntersectionObserverCallback
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
        observers.push(this)
      }
      observe() {}
      disconnect() { this.disconnected = true }
      intersect() {
        this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
      }
    }
    globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver
    const pages = [
      { items: [visit(3)], nextCursor: 'second' },
      { items: [visit(2)], nextCursor: 'third' },
      { items: [visit(1)], nextCursor: null },
    ]
    let failNext = false
    const model = new VisitsModel(rpcOf('history.searchVisits', async () => {
      if (failNext) {
        failNext = false
        throw new Error('offline')
      }
      return pages.shift()!
    }))
    model.sentinel.attach({} as Element)
    const unsubscribe = model.subscribe()
    try {
      await flush()
      expect(observers.length).toBe(1)
      failNext = true
      await expect(model.loadMore()).rejects.toThrow(/offline/)
      expect(observers.length).toBe(1)
      expect(observers[0]!.disconnected).toBe(false)
      observers[0]!.intersect()
      await flush()
      expect(observers[0]!.disconnected).toBe(true)
      expect(observers.length).toBe(2)
      observers[1]!.intersect()
      await flush()
      expect(model.done.value).toBe(true)
      expect(observers[1]!.disconnected).toBe(true)
      expect(observers.length).toBe(2)
      expect(model.items.value.map((item) => item.id)).toEqual([3, 2, 1])
    } finally {
      unsubscribe()
      if (original) globalThis.IntersectionObserver = original
      else Reflect.deleteProperty(globalThis, 'IntersectionObserver')
    }
  })

  it('owns filters independently from Urls and resets them for a new view instance', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const urlsRpc = rpcOf('history.search', async () => ({ items: [], nextCursor: null }))
    const visitsRpc = rpcOf('history.searchVisits', async () => ({ items: [], nextCursor: null }))
    const urls = new UrlsModel(urlsRpc)
    const visits = new VisitsModel(visitsRpc)
    expect(urls.filters).not.toBe(visits.filters)

    urls.filters.setInput(' Urls ')
    urls.filters.setRange(100, 200)
    vi.advanceTimersByTime(300)
    expect(urls.filters.query.value).toBe('Urls')
    expect(visits.filters.query.value).toBe('')
    expect(visits.filters.from.value).toBeNull()

    visits.filters.setInput(' Visits ')
    visits.filters.setRange(10, 20)
    vi.advanceTimersByTime(300)
    expect(visits.filters.query.value).toBe('Visits')
    expect(urls.filters.query.value).toBe('Urls')
    expect(urls.filters.from.value).toBe(100)
    expect(urls.filters.to.value).toBe(200)

    const nextVisits = new VisitsModel(visitsRpc)
    expect(nextVisits.filters.input.value).toBe('')
    expect(nextVisits.filters.query.value).toBe('')
    expect(nextVisits.filters.from.value).toBeNull()
    expect(nextVisits.filters.to.value).toBeNull()
    expect(nextVisits.items.value.length).toBe(0)
    expect(nextVisits.cursor.value).toBeNull()
  })
})
