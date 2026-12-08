import dayjs from 'dayjs'
import { isoDay } from '@/lib/date'
import { ALL_TIME_DAYS } from '@/lib/time-series'
import type { PeriodModel } from './period.model'

export interface DailyWindow {
  start: string
  end: string
}

// 'YYYY-MM-DD' bounds for the period's daily chart; null when all time has no visits
export function dailyWindow(
  period: PeriodModel,
  { firstVisit, lastVisit }: { firstVisit: number; lastVisit: number },
): DailyWindow | null {
  if (period.monthly.value) {
    const start = `${period.monthKey.value}-01`
    return { start, end: dayjs(start).endOf('month').format('YYYY-MM-DD') }
  }
  if (period.yearly.value) {
    const year = period.yearKey.value
    return { start: `${year}-01-01`, end: `${year}-12-31` }
  }
  if (lastVisit === 0) return null
  return {
    start: isoDay(Math.max(firstVisit, dayjs(lastVisit).subtract(ALL_TIME_DAYS - 1, 'day').valueOf())),
    end: isoDay(lastVisit),
  }
}
