import dayjs from 'dayjs'
import type { ComponentProps, ReactNode } from 'react'
import ChevronLeft from '~icons/mdi/chevron-left'
import ChevronRight from '~icons/mdi/chevron-right'
import { buttonSmGhost } from '@/components/ui/button'
import { ToggleGroupItem, ToggleGroupRoot } from '@/components/ui/toggle-group'
import type { PeriodModel, PeriodMode } from './period.model'

const PERIOD_OPTIONS: { value: PeriodMode; label: string }[] = [
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
  { value: 'all', label: 'All time' },
]

const DEFAULT_MODES: PeriodMode[] = ['month', 'year', 'all']

export function PeriodToggle({ period, modes = DEFAULT_MODES }: { period: PeriodModel; modes?: PeriodMode[] }) {
  return (
    <ToggleGroupRoot aria-label="Stats period" className="gap-1 text-sm">
      {PERIOD_OPTIONS.filter((o) => modes.includes(o.value)).map((o) => (
        <ToggleGroupItem
          key={o.value}
          selected={period.mode.value === o.value}
          onClick={() => period.setMode(o.value)}
          className="px-3 py-1 font-medium"
        >
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroupRoot>
  )
}

export function MonthNav({ period }: { period: PeriodModel }) {
  const month = dayjs(`${period.monthKey.value}-01`)
  return (
    <Stepper
      label={month.format('MMM YYYY')}
      previousLabel="Previous month"
      nextLabel="Next month"
      onPrevious={() => period.shiftMonth(-1)}
      onNext={() => period.shiftMonth(1)}
    />
  )
}

export function YearNav({ period }: { period: PeriodModel }) {
  return (
    <Stepper
      label={period.yearKey.value}
      previousLabel="Previous year"
      nextLabel="Next year"
      onPrevious={() => period.shiftYear(-1)}
      onNext={() => period.shiftYear(1)}
    />
  )
}

function Stepper({
  label,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: {
  label: string
  previousLabel: string
  nextLabel: string
  onPrevious: () => void
  onNext: () => void
}) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-sm border bg-bg-2 text-sm">
      <NavButton
        icon={<ChevronLeft width={15} height={15} />}
        aria-label={previousLabel}
        onClick={onPrevious}
      />
      <span className="px-1 font-medium tabular-nums">
        {label}
      </span>
      <NavButton
        icon={<ChevronRight width={15} height={15} />}
        aria-label={nextLabel}
        onClick={onNext}
      />
    </div>
  )
}

function NavButton({
  icon,
  children,
  ...props
}: ComponentProps<'button'> & { icon: ReactNode }) {
  return (
    <button
      type="button"
      className={buttonSmGhost}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}
