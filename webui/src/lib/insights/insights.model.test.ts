/// <reference types="node" />
import assert from 'node:assert/strict'
import { describe, it } from 'vitest'
import type { HistoryItem, SearchPage, StatsParams } from '@his/core'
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
const flush = () => new Promise<void>((resolve) => setImmediate(resolve))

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
    assert.equal(model.stats.value?.visits, 0)
    assert.deepEqual(model.visits.value.map((v) => v.id), [1])
    assert.equal(model.nextCursor.value, 'next')

    await model.loadMore()
    assert.deepEqual(model.visits.value.map((v) => v.id), [1, 2])
    assert.equal(model.nextCursor.value, null)
    assert.deepEqual(model.pageCalls.map((c) => c.cursor), [undefined, 'next'])
  })

  it('passes the current period scope to both calls', async () => {
    const model = new TestInsightsModel()
    const month = model.period.scope

    await model.reload()
    assert.deepEqual(model.statsCalls.at(-1), month)
    assert.deepEqual(model.pageCalls.at(-1)?.scope, month)

    model.period.setMode('year')
    await flush()
    assert.deepEqual(model.statsCalls.at(-1), { year: model.period.yearKey.value })
    assert.deepEqual(model.pageCalls.at(-1)?.scope, { year: model.period.yearKey.value })

    model.period.setMode('all')
    await flush()
    assert.deepEqual(model.statsCalls.at(-1), {})
    assert.deepEqual(model.pageCalls.at(-1)?.scope, {})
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

    assert.equal(model.stats.value?.visits, 2)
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

    assert.deepEqual(model.visits.value.map((v) => v.id), [2])
    assert.equal(model.nextCursor.value, null)
  })
})
