import { useId } from 'react'
import { buttonSmIconGhost } from '@/components/ui/button'
import CloseIcon from '~icons/mdi/close'
import CalendarIcon from '~icons/mdi/calendar-month-outline'
import { ToggleButton } from '@/components/ui/toggle-button'
import { GithubAvatar } from './Github.components'
import type { GithubGalleryModel } from './github-gallery.model'
import type { GalleryEntry } from './github-gallery-layout'

export function GithubGalleryPanel({ gallery }: { gallery: GithubGalleryModel }) {
  const titleId = useId()
  const { attach, handleClose, handleBackdrop } = gallery.dialog

  return (
    <dialog ref={attach} aria-labelledby={titleId} onClose={handleClose} onClick={handleBackdrop}
      className="fixed inset-0 m-auto h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-h-none max-w-none overflow-hidden rounded-lg border bg-bg-2 text-text shadow-2xl backdrop:bg-black/40 sm:h-[calc(100%-2rem)] sm:w-[calc(100%-2rem)]">
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between px-4 pt-3 pb-1">
          <h2 id={titleId} className="text-xs font-semibold tracking-wide text-muted">Repo gallery</h2>
          <div className="flex items-center gap-1">
            <ToggleButton title="Group repositories" aria-label="Group repositories" pressed={gallery.grouped.value} onClick={gallery.toggleGrouped}><CalendarIcon className="size-3.5" /></ToggleButton>
            <button type="button" aria-label="Close gallery panel" className={buttonSmIconGhost} onClick={gallery.dialog.close}><CloseIcon className="size-4.5" /></button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 items-start justify-center overflow-hidden p-2 @container-size sm:p-3">
          {gallery.status.value === 'loading' && <p role="status" className="m-auto text-sm text-muted">Loading repositories…</p>}
          {gallery.status.value === 'error' && <p role="status" className="m-auto text-sm text-muted">Could not load repositories.</p>}
          {gallery.status.value === 'ready' && (gallery.entries.value.length === 0
            ? <p role="status" className="m-auto text-sm text-muted">No repositories in this period.</p>
            : gallery.grouped.value ? <GithubGroupedGallery gallery={gallery} /> : <GithubGalleryGrid gallery={gallery} />)}
        </div>
      </div>
    </dialog>
  )
}

function GithubGalleryGrid({ gallery }: { gallery: GithubGalleryModel }) {
  const entries = gallery.entries.value
  const layout = gallery.layout.value
  if (!layout) return null
  const { cols, rows, aspect } = layout
  return (
    <div className="grid max-w-full gap-px" style={{ aspectRatio: aspect, width: `min(100%, ${100 * aspect}cqh)`, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
      {entries.map((entry) => <GithubGalleryTile key={entry.item.id} entry={entry} />)}
    </div>
  )
}

function GithubGroupedGallery({ gallery }: { gallery: GithubGalleryModel }) {
  const layout = gallery.groupedLayout.value
  if (!layout) return <p role="status" className="m-auto text-sm text-muted">There are too many repositories to display in one sheet.</p>
  const { aspect } = layout
  return (
    <div className="@container relative max-w-full" style={{ aspectRatio: aspect, width: `min(100%, ${100 * aspect}cqh)` }}>
      {layout.weekdays?.map((day) => <span key={day.label} className="absolute text-muted" style={day.style}>{day.label}</span>)}
      {layout.blocks.map((block) => (
        <div key={block.label}>
          <span className="absolute text-muted" style={block.style}>{block.label}{block.count > 0 ? ` (${block.count})` : ''}</span>
          {block.tiles.map(({ entry, style }) => (
            <div key={entry.item.id} className="absolute" style={style}>
              <GithubGalleryTile entry={entry} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function GithubGalleryTile({ entry: { item, owner, repo } }: { entry: GalleryEntry }) {
  return (
    <a href={item.url} target="_blank" rel="noreferrer" aria-label={`${owner}/${repo}`} title={`${owner}/${repo}`} className="@container flex h-full min-h-0 min-w-0 items-center overflow-hidden rounded-sm bg-bg-2 text-text no-underline hover:bg-bg-3 focus-visible:outline-2 focus-visible:outline-primary">
      <div className="flex w-full min-w-0 items-center gap-[4cqw] px-[5cqw]">
        <GithubAvatar owner={owner} size={48} className="h-auto w-[22cqw]" />
        <span className="grid min-w-0 leading-tight" style={{ fontSize: '7cqw' }}>
          <span className="truncate">{repo}</span>
          <span className="truncate text-muted">{owner}</span>
        </span>
      </div>
    </a>
  )
}
