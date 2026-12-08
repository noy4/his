import { describe, expect, it } from 'vitest'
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
    expect(dailyWindow(period('month', '2026-11'), { firstVisit: 1, lastVisit: 2 }))
      .toEqual({ start: '2026-11-01', end: '2026-11-30' })
  })

  it('covers the whole selected year', () => {
    expect(dailyWindow(period('year', '2026'), { firstVisit: 1, lastVisit: 2 }))
      .toEqual({ start: '2026-01-01', end: '2026-12-31' })
  })

  it('limits all time to the trailing window ending at the last visit', () => {
    const firstVisit = new Date('2020-01-01T12:00:00').getTime()
    const lastVisit = new Date('2026-12-31T12:00:00').getTime()
    expect(dailyWindow(period('all'), { firstVisit, lastVisit }))
      .toEqual({ start: '2026-10-03', end: '2026-12-31' })
  })

  it('returns null when all time has no visits', () => {
    expect(dailyWindow(period('all'), { firstVisit: 0, lastVisit: 0 })).toBeNull()
  })
})
