/// <reference types="node" />
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { dailyWindow } from './daily-window.ts'
import { PeriodModel, type PeriodMode } from './period.model.ts'

function period(mode: PeriodMode, key?: string): PeriodModel {
  const model = new PeriodModel({ onChange: () => {} })
  model.mode.value = mode
  if (mode === 'month' && key) model.monthKey.value = key
  if (mode === 'year' && key) model.yearKey.value = key
  return model
}

describe('dailyWindow', () => {
  it('covers the whole selected month', () => {
    assert.deepEqual(
      dailyWindow(period('month', '2026-11'), { firstVisit: 1, lastVisit: 2 }),
      { start: '2026-11-01', end: '2026-11-30' },
    )
  })

  it('covers the whole selected year', () => {
    assert.deepEqual(
      dailyWindow(period('year', '2026'), { firstVisit: 1, lastVisit: 2 }),
      { start: '2026-01-01', end: '2026-12-31' },
    )
  })

  it('limits all time to the trailing window ending at the last visit', () => {
    const firstVisit = new Date('2020-01-01T12:00:00').getTime()
    const lastVisit = new Date('2026-12-31T12:00:00').getTime()
    assert.deepEqual(
      dailyWindow(period('all'), { firstVisit, lastVisit }),
      { start: '2026-10-03', end: '2026-12-31' },
    )
  })

  it('returns null when all time has no visits', () => {
    assert.equal(dailyWindow(period('all'), { firstVisit: 0, lastVisit: 0 }), null)
  })
})
