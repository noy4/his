import { describe, expect, it } from 'vitest'
import type { HistoryItem, SearchPage, StatsParams } from '@his/core'
import { flush } from '@/testing/flush'
import { InsightsModel } from './insights.model'

interface Stats { visits: number }

function item(id: number): HistoryItem {
  return {
    id,
    url: 'https://example.com',
    title: 'Example',
    visitCount: 1,
    typedCount: 0,
    firstVisit: id,
    lastVisit: id,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

// let pending continuations finish
class TestInsightsModel extends InsightsModel<Stats> {
  readonly statsCalls: StatsParams[] = []
  readonly pageCalls: { scope: StatsParams; cursor: string | undefined }[] = []
  statsHandler: (scope: StatsParams) => Promise<Stats> = async () => ({ visits: 0 })
  pageHandler: (scope: StatsParams, cursor: string | undefined) => Promise<SearchPage> = async () => ({
    items: [],
    nextCursor: null,
  })

  protected fetchStats(scope: StatsParams): Promise<Stats> {
    this.statsCalls.push(scope)
    return this.statsHandler(scope)
  }

  protected fetchPage(scope: StatsParams, cursor: string | undefined): Promise<SearchPage> {
    this.pageCalls.push({ scope, cursor })
    return this.pageHandler(scope, cursor)
  }
}

describe('InsightsModel', () => {
  it('reloads stats and the first page, then appends the next page', async () => {
    const model = new TestInsightsModel()
    model.pageHandler = async (_scope, cursor) => cursor
      ? { items: [item(2)], nextCursor: null }
      : { items: [item(1)], nextCursor: 'next' }

    await model.reload()
    expect(model.stats.value?.visits).toBe(0)
    expect(model.visits.value.map((v) => v.id)).toEqual([1])
    expect(model.nextCursor.value).toBe('next')

    await model.loadMore()
    expect(model.visits.value.map((v) => v.id)).toEqual([1, 2])
    expect(model.nextCursor.value).toBeNull()
    expect(model.pageCalls.map((c) => c.cursor)).toEqual([undefined, 'next'])
  })

  it('passes the current period scope to both calls', async () => {
    const model = new TestInsightsModel()
    const month = model.period.scope

    await model.reload()
    expect(model.statsCalls.at(-1)).toEqual(month)
    expect(model.pageCalls.at(-1)?.scope).toEqual(month)

    model.period.setMode('year')
    await flush()
    expect(model.statsCalls.at(-1)).toEqual({ year: model.period.yearKey.value })
    expect(model.pageCalls.at(-1)?.scope).toEqual({ year: model.period.yearKey.value })

    model.period.setMode('all')
    await flush()
    expect(model.statsCalls.at(-1)).toEqual({})
    expect(model.pageCalls.at(-1)?.scope).toEqual({})
  })

  it('keeps the newest stats response when requests overlap', async () => {
    const model = new TestInsightsModel()
    const first = deferred<Stats>()
    const second = deferred<Stats>()
    let calls = 0
    model.statsHandler = async () => {
      calls += 1
      return calls === 1 ? first.promise : second.promise
    }

    const a = model.reload()
    const b = model.reload()
    second.resolve({ visits: 2 })
    await b
    first.resolve({ visits: 1 })
    await a

    expect(model.stats.value?.visits).toBe(2)
  })

  it('drops a page that resolves after a newer one', async () => {
    const model = new TestInsightsModel()
    const first = deferred<SearchPage>()
    const second = deferred<SearchPage>()
    let calls = 0
    model.pageHandler = async () => {
      calls += 1
      return calls === 1 ? first.promise : second.promise
    }

    const a = model.loadVisits()
    const b = model.loadVisits()
    second.resolve({ items: [item(2)], nextCursor: null })
    await b
    first.resolve({ items: [item(1)], nextCursor: 'stale' })
    await a

    expect(model.visits.value.map((v) => v.id)).toEqual([2])
    expect(model.nextCursor.value).toBeNull()
  })
})
