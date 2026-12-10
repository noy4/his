import type { ComponentProps } from 'react'
import { cn } from 'cn'
import { buttonSmIconGhost } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import CalendarIcon from '~icons/mdi/calendar-month-outline'
import DownloadIcon from '~icons/mdi/download-outline'
import { ToggleButton } from '@/components/ui/toggle-button'
import { GithubAvatar } from './Github.components'
import type { GithubGalleryModel } from './github-gallery.model'
import type { GalleryEntry } from './github-gallery-layout'

export function GithubGalleryPanel({ gallery }: { gallery: GithubGalleryModel }) {
  return (
    <Card className="mt-4">
      <GalleryContent>
        <GalleryHeader>
          <GalleryTitle>Repo gallery</GalleryTitle>
          <GalleryActions>
            <GalleryGroupToggle pressed={gallery.grouped.value} onClick={gallery.toggleGrouped} />
            <GallerySave
              disabled={!gallery.canSave.value}
              onClick={gallery.save}
            />
          </GalleryActions>
        </GalleryHeader>
        {gallery.saveError.value && (
          <GalleryNotice role="alert">Could not save gallery.</GalleryNotice>
        )}
        {gallery.missingAvatars.value && (
          <GalleryNotice role="status">Some avatars could not be included in the saved image.</GalleryNotice>
        )}
        <GalleryViewport>
          {gallery.status.value === 'loading' && <GalleryMessage>Loading repositories…</GalleryMessage>}
          {gallery.status.value === 'error' && <GalleryMessage>Could not load repositories.</GalleryMessage>}
          {gallery.status.value === 'ready' && (gallery.entries.value.length === 0
            ? <GalleryMessage>No repositories in this period.</GalleryMessage>
            : gallery.grouped.value ? <GithubGroupedGallery gallery={gallery} /> : <GithubGalleryGrid gallery={gallery} />)}
        </GalleryViewport>
      </GalleryContent>
    </Card>
  )
}

function GalleryContent(props: ComponentProps<'div'>) {
  return <div className="flex h-full flex-col" {...props} />
}

function GalleryHeader(props: ComponentProps<'header'>) {
  return <header className="flex shrink-0 items-center justify-between pb-3" {...props} />
}

function GalleryTitle(props: ComponentProps<'h2'>) {
  return <h2 className="text-xs font-semibold tracking-wide text-muted" {...props} />
}

function GalleryActions(props: ComponentProps<'div'>) {
  return <div className="flex items-center gap-1" {...props} />
}

function GalleryGroupToggle(props: ComponentProps<typeof ToggleButton>) {
  return (
    <ToggleButton title="Group repositories" aria-label="Group repositories" {...props}>
      <CalendarIcon className="size-3.5" />
    </ToggleButton>
  )
}

function GallerySave(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      title="Save gallery. Saved images may omit avatars; take a screenshot to include them."
      aria-label="Save gallery"
      className={buttonSmIconGhost}
      {...props}
    >
      <DownloadIcon className="size-3.5" />
    </button>
  )
}

function GalleryViewport(props: ComponentProps<'div'>) {
  return <div className="flex min-h-32 items-start justify-center overflow-hidden @container" {...props} />
}

function GalleryMessage(props: ComponentProps<'p'>) {
  return <p role="status" className="m-auto text-sm text-muted" {...props} />
}

function GalleryNotice(props: ComponentProps<'p'>) {
  return <p className="px-4 text-sm text-warn" {...props} />
}

function GallerySheet({ aspect, ...props }: ComponentProps<'div'> & { aspect: number }) {
  return (
    <div
      className="@container relative max-w-full overflow-hidden rounded-lg bg-wall-bg"
      style={{ aspectRatio: aspect, width: '100%' }}
      {...props}
    />
  )
}

function GallerySheetTitle({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cn('absolute leading-none font-semibold text-wall-title', className)} {...props} />
}

function GalleryGroupLabel(props: ComponentProps<'span'>) {
  return <span className="absolute text-muted" {...props} />
}

function GithubGalleryGrid({ gallery }: { gallery: GithubGalleryModel }) {
  const entries = gallery.entries.value
  const layout = gallery.layout.value
  if (!layout) return null
  const { cols, rows, sheetAspect } = layout
  return (
    <GallerySheet aspect={sheetAspect}>
      <GallerySheetTitle className="top-[3cqw] left-[3%] text-[2cqw]">
        {gallery.sheetTitle.value}
      </GallerySheetTitle>
      <div
        className="absolute inset-x-[3%] top-[6.6cqw] bottom-[3cqw] grid gap-px"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {entries.map((entry) => <GithubGalleryTile key={entry.item.id} entry={entry} />)}
      </div>
    </GallerySheet>
  )
}

function GithubGroupedGallery({ gallery }: { gallery: GithubGalleryModel }) {
  const layout = gallery.groupedLayout.value
  if (!layout) return <GalleryMessage>There are too many repositories to display in one sheet.</GalleryMessage>
  const { aspect } = layout
  return (
    <GallerySheet aspect={aspect}>
      <GallerySheetTitle style={layout.titleStyle}>
        {gallery.sheetTitle.value}
      </GallerySheetTitle>
      {layout.weekdays?.map((day) => (
        <span key={day.label} className="absolute text-muted" style={day.style}>{day.label}</span>
      ))}
      {layout.blocks.map((block) => (
        <div key={block.label}>
          <GalleryGroupLabel style={block.style}>
            {block.label}{block.count > 0 ? ` (${block.count})` : ''}
          </GalleryGroupLabel>
          {block.tiles.map(({ entry, style }) => (
            <div key={entry.item.id} className="absolute" style={style}>
              <GithubGalleryTile entry={entry} />
            </div>
          ))}
        </div>
      ))}
    </GallerySheet>
  )
}

function GithubGalleryTile({ entry: { item, owner, repo } }: { entry: GalleryEntry }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${owner}/${repo}`}
      title={`${owner}/${repo}`}
      className="@container flex h-full min-h-0 min-w-0 items-center overflow-hidden rounded-sm bg-bg-2 text-text no-underline hover:bg-bg-3 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <div className="flex w-full min-w-0 items-center gap-[4cqw] px-[5cqw]">
        <GithubAvatar owner={owner} size={48} className="size-[22cqw] object-cover" />
        <span className="grid min-w-0 leading-tight" style={{ fontSize: '7cqw' }}>
          <span className="truncate">{repo}</span>
          <span className="truncate text-muted">{owner}</span>
        </span>
      </div>
    </a>
  )
}
