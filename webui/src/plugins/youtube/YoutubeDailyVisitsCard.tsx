import { Card, CardTitle } from '@/components/ui/card'
import { ToggleChip } from '@/components/ui/toggle-chip'
import { useState } from 'react'
import { EmptyMessage } from '@/components/view/RecentItems'
import { dailyWindow } from '@/lib/period/daily-window'
import { dailySeries } from '@/lib/time-series'
import { YoutubeDailyVisitsChart, type YoutubeDailyVisitTop, type YoutubeDayKey } from './YoutubeDailyVisitsChart'
import type { YoutubeModel } from './youtube.model'

const KINDS: { value: YoutubeDayKey; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'video', label: 'Videos' },
  { value: 'shorts', label: 'Shorts' },
  { value: 'other', label: 'Other' },
]

const EMPTY_TOP: YoutubeDailyVisitTop = { video: [], shorts: [], other: [] }
const ZERO = { all: 0, video: 0, shorts: 0, other: 0, top: EMPTY_TOP }

export function YoutubeDailyVisitsCard({ yt }: { yt: YoutubeModel }) {
  const [kind, setKind] = useState<YoutubeDayKey>('video')
  const stats = yt.stats.value
  if (!stats) return null

  const topByDay = new Map(stats.byDayTop.map((d) => [d.day, { video: d.video, shorts: d.shorts, other: d.other }]))
  const source = stats.byDay.map((d) => ({ ...d, top: topByDay.get(d.day) ?? EMPTY_TOP }))
  const span = dailyWindow(yt.period, stats.totals)
  const daily = span ? dailySeries(source, span.start, span.end, ZERO) : []

  return (
    <Card>
      <CardTitle>Daily Visits</CardTitle>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {KINDS.map((k) => (
          <ToggleChip
            key={k.value}
            selected={kind === k.value}
            onClick={() => setKind(k.value)}
          >
            {k.label}
          </ToggleChip>
        ))}
      </div>
      {stats.totals.lastVisit === 0
        ? <EmptyMessage />
        : <YoutubeDailyVisitsChart data={daily} dataKey={kind} />}
    </Card>
  )
}
