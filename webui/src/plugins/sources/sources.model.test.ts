import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SyncSummary } from '@/app/api'
import { rpcOf } from '@/testing/rpc'
import { flush } from '@/testing/flush'
import { SourcesModel } from './sources.model.ts'

const summary: SyncSummary = {
  startedAt: 1, finishedAt: 2,
  attempted: 2, failures: 2, skipped: 0, insertedVisits: 0, touchedUrls: 0,
  errors: ['First source failed', 'Second source failed'],
}
const failed: SyncSummary = summary
const success: SyncSummary = {
  ...failed, startedAt: 3, finishedAt: 4, failures: 0, skipped: 1, errors: [],
}

afterEach(() => {
  vi.useRealTimers()
})

describe('SourcesModel sync status', () => {
  it('shows the combined sync errors and clears them on a later refresh', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    let status: SyncSummary = failed
    const model = new SourcesModel(rpcOf({
      'sources.list': async () => [],
      'settings.get': async () => ({ sync_targets: [] }),
      'sync.status': async () => status,
    }))
    try {
      const unsubscribe = model.subscribe()
      await flush()
      expect(model.error.value).toBe('First source failed\nSecond source failed')
      status = success
      vi.advanceTimersByTime(30_000)
      await flush()
      expect(model.error.value).toBeNull()
      unsubscribe()
    } finally {
      vi.useRealTimers()
    }
  })

  it('refreshes while subscribed and stops polling after unsubscribe', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    let status = failed
    let calls = 0
    const model = new SourcesModel(rpcOf({
      'sources.list': async () => [],
      'settings.get': async () => ({ sync_targets: [] }),
      'sync.status': async () => { calls++; return status },
    }))
    try {
      const unsubscribe = model.subscribe()
      await flush()
      expect(model.lastSync.value).toEqual(failed)
      status = success
      vi.advanceTimersByTime(30_000)
      await flush()
      expect(model.lastSync.value).toEqual(success)
      unsubscribe()
      vi.advanceTimersByTime(30_000)
      expect(calls).toBe(2)
      const again = model.subscribe()
      await flush()
      expect(calls).toBe(3)
      again()
    } finally {
      vi.useRealTimers()
    }
  })

  it('ignores stale requests and retains the last status on failure', async () => {
    let resolveFirst!: (status: SyncSummary) => void
    let calls = 0
    const model = new SourcesModel(rpcOf({
      'sources.list': async () => [],
      'settings.get': async () => ({ sync_targets: [] }),
      'sync.status': async () => {
        calls++
        if (calls === 1) return new Promise<SyncSummary>((resolve) => { resolveFirst = resolve })
        if (calls === 2) return success
        throw new Error('offline')
      },
    }))
    const first = model.subscribe()
    first()
    const second = model.subscribe()
    await flush()
    resolveFirst(failed)
    await flush()
    expect(model.lastSync.value).toEqual(success)
    second()
    const third = model.subscribe()
    await flush()
    expect(model.lastSync.value).toEqual(success)
    third()
  })

  it('refreshes the shared status after manual sync and a subsequent retry', async () => {
    let status: SyncSummary | null = null
    let calls = 0
    const model = new SourcesModel(rpcOf({
      'sources.list': async () => [],
      'settings.get': async () => ({ sync_targets: ['browser'] }),
      'sync.status': async () => status,
      'sync.run': async () => { status = ++calls === 1 ? failed : success; return status },
    }))
    const unsubscribe = model.subscribe()
    try {
      await flush()
      model.syncSelected()
      await flush()
      expect(model.lastSync.value).toEqual(failed)
      expect(model.running.value).toBe(false)
      model.syncSelected()
      await flush()
      expect(model.lastSync.value).toEqual(success)
      expect(model.error.value).toBeNull()
    } finally {
      unsubscribe()
    }
  })

  it('shows RPC errors and replaces them with the summary on retry', async () => {
    let calls = 0
    const model = new SourcesModel(rpcOf({
      'sources.list': async () => [],
      'settings.get': async () => ({ sync_targets: ['browser'] }),
      'sync.status': async () => success,
      'sync.run': async () => { if (++calls === 1) throw new Error('RPC failed'); return summary },
    }))
    const unsubscribe = model.subscribe()
    try {
      await flush()
      model.syncSelected()
      await flush()
      expect(model.error.value).toBe('RPC failed')
      expect(model.lastSync.value).toEqual(success)
      model.syncSelected()
      await flush()
      expect(model.error.value).toBe('First source failed\nSecond source failed')
      expect(model.lastSync.value).toEqual(summary)
    } finally {
      unsubscribe()
    }
  })

  it('retains the sync status if refreshing sources fails', async () => {
    let shouldFail = false
    const model = new SourcesModel(rpcOf({
      'sources.list': async () => { if (shouldFail) throw new Error('refresh failed'); return [] },
      'settings.get': async () => ({ sync_targets: ['browser'] }),
      'sync.status': async () => failed,
      'sync.run': async () => summary,
    }))
    const unsubscribe = model.subscribe()
    try {
      await flush()
      shouldFail = true
      model.syncSelected()
      await flush()
      expect(model.lastSync.value).toEqual(failed)
      expect(model.error.value).toBe('Could not refresh sources')
      expect(model.running.value).toBe(false)
    } finally {
      unsubscribe()
    }
  })
})
