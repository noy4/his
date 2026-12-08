import { computed, signal } from '@preact/signals-react'
import dayjs from 'dayjs'

export type PeriodMode = 'month' | 'year' | 'all'

const MONTH_FORMAT = 'YYYY-MM'
const YEAR_FORMAT = 'YYYY'
// mock: open on the previous month so early-month views aren't empty
const DEFAULT_MONTH_OFFSET = import.meta.env?.VITE_USE_MOCK_API === 'true' ? 1 : 0

export class PeriodModel {
  readonly mode = signal<PeriodMode>('month')
  readonly monthKey = signal(dayjs().subtract(DEFAULT_MONTH_OFFSET, 'month').format(MONTH_FORMAT))
  readonly yearKey = signal(dayjs().subtract(DEFAULT_MONTH_OFFSET, 'month').format(YEAR_FORMAT))
  readonly monthly = computed(() => this.mode.value === 'month')
  readonly yearly = computed(() => this.mode.value === 'year')
  #onChange: () => void

  constructor({ onChange }: { onChange: () => void }) {
    this.#onChange = onChange
  }

  // effective month — undefined outside 'month' mode
  get month(): string | undefined {
    return this.monthly.value ? this.monthKey.value : undefined
  }

  // effective year — undefined outside 'year' mode
  get year(): string | undefined {
    return this.yearly.value ? this.yearKey.value : undefined
  }

  // RPC period params for the current mode; empty for all time
  get scope(): { month?: string; year?: string } {
    if (this.monthly.value) return { month: this.monthKey.value }
    if (this.yearly.value) return { year: this.yearKey.value }
    return {}
  }

  setMode(next: PeriodMode): void {
    if (this.mode.value === next) return
    this.mode.value = next
    this.#onChange()
  }

  shiftMonth(delta: number): void {
    this.monthKey.value = dayjs(`${this.monthKey.value}-01`).add(delta, 'month').format(MONTH_FORMAT)
    if (this.monthly.value) this.#onChange()
  }

  shiftYear(delta: number): void {
    this.yearKey.value = dayjs(`${this.yearKey.value}-01-01`).add(delta, 'year').format(YEAR_FORMAT)
    if (this.yearly.value) this.#onChange()
  }
}
