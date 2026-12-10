import type { HistoryItem, YoutubeVisitKind } from '@his/core'
import { Card, CardTitle } from '@/components/ui/card'
import { ToggleChip } from '@/components/ui/toggle-chip'
import { parseYoutubeTitle, parseYoutubeUrl } from '@his/core'
import { HistoryItemRow } from '@/components/view/HistoryRow'
import { EmptyMessage, ItemsGroupRoot, ItemsGroupTitle, ItemsToolbarRoot, ItemsViewToggle, LoadMoreSentinel } from '@/components/view/RecentItems'
import { groupItemsByDate } from '@/components/view/group-items'
import { ToggleButton } from '@/components/ui/toggle-button'
import { fmtNum } from '@/lib/format'
import CalendarIcon from '~icons/mdi/calendar-month-outline'
import { YoutubeGalleryPanel, YoutubeGalleryTrigger } from './YoutubeGalleryPanel'
import { YoutubeItemCard, YoutubeItemCardGrid } from './YoutubeItemCard'
import { YoutubeItemAvatar } from './Youtube.components'
import { YOUTUBE_KIND_LABELS } from './youtube.labels'
import type { YoutubeModel } from './youtube.model'

export function YoutubeRecentItemsCard({ yt }: { yt: YoutubeModel }) {
  const { attach } = yt.sentinel
  const hasMore = yt.nextCursor.value !== null
  const isCardView = yt.view.value === 'card'
  const grouped = yt.grouped.value
  const visits = yt.visits.value
  const groups = grouped ? groupItemsByDate(visits) : null

  return (
    <Card className="mt-4">
      <CardTitle>Recent Items</CardTitle>
      <ItemsToolbarRoot>
        <YoutubeItemsKindFilter yt={yt} />
        <span className="ml-auto" />
        <YoutubeGalleryTrigger onClick={yt.gallery.dialog.open} />
        <ToggleButton
          title="Group by date"
          aria-label="Group by date"
          pressed={grouped}
          onClick={() => yt.setGrouped(!grouped)}
        >
          <CalendarIcon width={14} height={14} />
        </ToggleButton>
        <ItemsViewToggle
          value={yt.view.value}
          onChange={(v) => yt.setView(v)}
        />
      </ItemsToolbarRoot>
      <YoutubeGalleryPanel gallery={yt.gallery} />

      {visits.length === 0 && <EmptyMessage text="No items" />}

      {groups
        ? groups.map((group) => (
          <YoutubeItemsGroup
            key={group.label}
            label={group.label}
            items={group.items}
            isCardView={isCardView}
          />
        ))
        : visits.length > 0 && (
          <YoutubeItemsGroup items={visits} isCardView={isCardView} />
        )}
      {hasMore && <LoadMoreSentinel ref={attach} />}
    </Card>
  )
}

// --- components ---

const KIND_OPTIONS: { value: YoutubeVisitKind; label: string }[] = [
  { value: 'all', label: YOUTUBE_KIND_LABELS.all },
  { value: 'video', label: YOUTUBE_KIND_LABELS.video },
  { value: 'shorts', label: YOUTUBE_KIND_LABELS.shorts },
  { value: 'channel', label: YOUTUBE_KIND_LABELS.channel },
  { value: 'playlist', label: YOUTUBE_KIND_LABELS.playlist },
  { value: 'search', label: YOUTUBE_KIND_LABELS.search },
  { value: 'other', label: YOUTUBE_KIND_LABELS.other },
]

function YoutubeItemsKindFilter({ yt }: { yt: YoutubeModel }) {
  const kind = yt.kind.value
  const counts = yt.stats.value?.kindCounts
  return (
    <>
      {KIND_OPTIONS.map(({ value, label }) => (
        <ToggleChip
          key={value}
          selected={kind === value}
          onClick={() => yt.setKind(value)}
        >
          {label}
          {counts && <span className="ml-1 tabular-nums opacity-60">{fmtNum(counts[value])}</span>}
        </ToggleChip>
      ))}
    </>
  )
}

function YoutubeItemsGroup({ label, items, isCardView }: {
  label?: string
  items: HistoryItem[]
  isCardView: boolean
}) {
  return (
    <ItemsGroupRoot>
      {label && <ItemsGroupTitle>{label}</ItemsGroupTitle>}
      {isCardView ? (
        <YoutubeItemCardGrid>
          {items.map((item) => (
            <YoutubeItemCard key={item.id} item={item} />
          ))}
        </YoutubeItemCardGrid>
      ) : (
        items.map((item) => (
          <YoutubeItemRow key={item.id} item={item} />
        ))
      )}
    </ItemsGroupRoot>
  )
}

function YoutubeItemRow({ item }: { item: HistoryItem }) {
  const info = parseYoutubeUrl(item.url)
  if (!info) return null
  const { name } = parseYoutubeTitle(item.title || item.url, info)
  return (
    <HistoryItemRow
      item={item}
      title={name}
      icon={<YoutubeItemAvatar info={info} size={24} />}
    />
  )
}
