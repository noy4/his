import type { ViewContext } from '../types'
import { parseSearchQuery, type HistoryItem } from '@his/core'
import { Card, CardTitle } from '@/components/ui/card'
import { dateLabel, daySpan, timeLabel } from '@/lib/date'
import { fmtNum } from '@/lib/format'
import { dailyWindow } from '@/lib/period/daily-window'
import { dailySeries } from '@/lib/time-series'
import { MonthNav, PeriodToggle, YearNav } from '@/lib/period/Period'
import { useModel } from '@/lib/useModel'
import { DailyBars, PeriodSummary, Stat, StatsContentRoot, StatsHeaderRoot } from '@/components/view/Stats'
import { ViewRoot } from '@/components/view/ViewRoot'
import { EmptyMessage, ItemsGroupRoot, ItemsGroupTitle, LoadMoreSentinel } from '@/components/view/RecentItems'
import { groupItemsByDate } from '@/components/view/group-items'
import MagnifyIcon from '~icons/mdi/magnify'
import TagIcon from '~icons/mdi/tag-outline'
import EngineIcon from '~icons/mdi/search-web'
import GoogleIcon from '~icons/logos/google-icon'
import BingIcon from '~icons/logos/bing'
import DuckDuckGoIcon from '~icons/logos/duckduckgo'
import BraveIcon from '~icons/logos/brave'
import type { IconComponent } from '@/components/icons'
import { KeywordsModel } from './keywords.model'
import { KeywordsSkeleton } from './KeywordsSkeleton'

export function Keywords({ app }: { app: ViewContext }) {
  const ctx = useModel(() => new KeywordsModel(app.rpc))
  const stats = ctx.stats.value
  if (!stats) return <KeywordsSkeleton />
  const monthly = ctx.period.monthly.value
  const yearly = ctx.period.yearly.value

  return (
    <ViewRoot>
      <StatsHeaderRoot>
        {monthly ? <MonthNav period={ctx.period} /> : yearly ? <YearNav period={ctx.period} /> : <div />}
        <PeriodToggle period={ctx.period} />
      </StatsHeaderRoot>
      <StatsContentRoot>
        <OverviewCard ctx={ctx} />
        <DailyCard ctx={ctx} />
      </StatsContentRoot>
      <RecentCard ctx={ctx} />
    </ViewRoot>
  )
}

// --- components ---

function OverviewCard({ ctx }: { ctx: KeywordsModel }) {
  const stats = ctx.stats.value
  if (!stats) return null
  const totals = stats.totals
  const days = daySpan(totals.firstVisit, totals.lastVisit)
  return (
    <Card>
      <CardTitle>Overview</CardTitle>
      <div className="grid grid-cols-2 gap-4">
        <Stat label="searches" value={fmtNum(totals.searches)} icon={MagnifyIcon} />
        <Stat label="keywords" value={fmtNum(totals.keywords)} icon={TagIcon} />
      </div>
      {!ctx.period.monthly.value && (
        <PeriodSummary
          firstVisit={totals.firstVisit}
          lastVisit={totals.lastVisit}
          days={days}
          className="mt-4 border-t pt-3"
        />
      )}
    </Card>
  )
}

function DailyCard({ ctx }: { ctx: KeywordsModel }) {
  const stats = ctx.stats.value
  if (!stats) return null
  const span = dailyWindow(ctx.period, stats.totals)
  const daily = span ? dailySeries(stats.byDay, span.start, span.end, { visits: 0 }) : []
  const avg = daily.length > 0
    ? daily.reduce((sum, d) => sum + d.visits, 0) / daily.length
    : 0
  return (
    <Card>
      <CardTitle>Daily Searches</CardTitle>
      <DailyBars data={daily} avg={avg} />
    </Card>
  )
}

function RecentCard({ ctx }: { ctx: KeywordsModel }) {
  const { attach } = ctx.sentinel
  const groups = groupItemsByDate(ctx.visits.value)
  const hasMore = ctx.nextCursor.value !== null
  return (
    <Card className="mt-4">
      <CardTitle>Recent Searches</CardTitle>
      {groups.length === 0 && <EmptyMessage text="No searches" />}
      {groups.map((group) => (
        <ItemsGroupRoot key={group.label}>
          <ItemsGroupTitle>{group.label}</ItemsGroupTitle>
          {group.items.map((item) => <RecentRow key={item.id} item={item} />)}
        </ItemsGroupRoot>
      ))}
      {hasMore && <LoadMoreSentinel ref={attach} />}
    </Card>
  )
}

function RecentRow({ item }: { item: HistoryItem }) {
  const info = parseSearchQuery(item.url)
  if (info === null) return null
  const Icon = ENGINE_ICONS[info.engine] ?? EngineIcon
  const title = `${dateLabel(item.lastVisit)} ${timeLabel(item.lastVisit)}`
  return (
    <a
      className="flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-2 text-inherit no-underline hover:bg-bg-3"
      href={item.url}
      target="_blank"
      rel="noreferrer"
    >
      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-bg-3">
        <Icon width={16} height={16} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{info.term}</span>
      <time
        dateTime={new Date(item.lastVisit).toISOString()}
        title={title}
        className="shrink-0 font-mono text-xs text-muted"
      >
        {timeLabel(item.lastVisit)}
      </time>
    </a>
  )
}

const ENGINE_ICONS: Partial<Record<string, IconComponent>> = {
  google: GoogleIcon,
  bing: BingIcon,
  duckduckgo: DuckDuckGoIcon,
  brave: BraveIcon,
}
