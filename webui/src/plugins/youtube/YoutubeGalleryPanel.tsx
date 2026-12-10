import { useId, type ComponentProps, type MouseEvent } from 'react'
import { buttonSmIconGhost } from '@/components/ui/button'
import { ToggleButton } from '@/components/ui/toggle-button'
import { fmtNum } from '@/lib/format'
import CalendarIcon from '~icons/mdi/calendar-month-outline'
import CloseIcon from '~icons/mdi/close'
import DownloadIcon from '~icons/mdi/download-outline'
import ImageCheckIcon from '~icons/mdi/image-check'
import ImagesIcon from '~icons/mdi/image-multiple-outline'
import type { YoutubeGalleryModel } from './youtube-gallery.model'

export function YoutubeGalleryPanel({ gallery }: { gallery: YoutubeGalleryModel }) {
  const titleId = useId()
  const { attach } = gallery
  const status = gallery.status.value
  const items = gallery.items.value

  return (
    <GalleryDialog ref={attach} aria-labelledby={titleId} onClose={gallery.handleClose}>
      <GalleryContent>
        <GalleryHeader>
          <GalleryHeading>
            <GalleryTitle id={titleId}>Video gallery</GalleryTitle>
            <GallerySeparator />
            <GalleryPeriod>{gallery.periodLabel.value}</GalleryPeriod>
            {status === 'ready' && (
              <>
                <GallerySeparator />
                <GalleryCount>{fmtNum(items.length)} videos</GalleryCount>
              </>
            )}
          </GalleryHeading>
          <GalleryActions>
            <GalleryAvailableToggle pressed={gallery.availableOnly.value} onClick={gallery.toggleAvailable} />
            <GalleryGroupToggle pressed={gallery.grouped.value} onClick={gallery.toggleGrouped} />
            <GallerySave disabled={!gallery.canSave.value} onClick={gallery.save} />
            <GalleryClose onClick={gallery.close} />
          </GalleryActions>
        </GalleryHeader>
        <GalleryViewport>
          {status === 'loading' && <GalleryMessage>Loading videos…</GalleryMessage>}
          {status === 'error' && <GalleryMessage>Could not load videos.</GalleryMessage>}
          {status === 'draw-error' && <GalleryMessage>Could not draw gallery.</GalleryMessage>}
          {status === 'ready' && (items.length === 0
            ? <GalleryMessage>No videos in this period.</GalleryMessage>
            : <GalleryGrid gallery={gallery} />)}
        </GalleryViewport>
      </GalleryContent>
    </GalleryDialog>
  )
}

// --- components ---

export function YoutubeGalleryTrigger(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      title="Open gallery panel"
      aria-label="Open gallery panel"
      aria-haspopup="dialog"
      className={buttonSmIconGhost}
      {...props}
    >
      <ImagesIcon className="size-3.5" />
    </button>
  )
}

function GalleryDialog(props: ComponentProps<'dialog'>) {
  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    const dialog = event.currentTarget
    if (event.target !== dialog) return

    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    const { clientX, clientY } = event
    if (clientX < left || clientX >= right || clientY < top || clientY >= bottom) {
      dialog.close()
    }
  }

  return (
    <dialog
      className="fixed inset-0 m-auto h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-h-none max-w-none overflow-hidden rounded-lg border bg-bg-2 text-text shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm motion-safe:transition-opacity motion-safe:duration-100 motion-safe:ease-out motion-safe:starting:open:opacity-0 sm:h-[calc(100%-2rem)] sm:w-[calc(100%-2rem)]"
      {...props}
      onClick={handleClick}
    />
  )
}

function GalleryContent(props: ComponentProps<'div'>) {
  return <div className="flex h-full flex-col" {...props} />
}

function GalleryHeader(props: ComponentProps<'header'>) {
  return <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-1" {...props} />
}

function GalleryHeading(props: ComponentProps<'div'>) {
  return <div className="flex items-baseline gap-2" {...props} />
}

function GalleryTitle(props: ComponentProps<'h2'>) {
  return <h2 className="text-xs font-semibold tracking-wide text-muted" {...props} />
}

function GallerySeparator() {
  return <span aria-hidden="true" className="text-xs text-muted">·</span>
}

function GalleryPeriod(props: ComponentProps<'span'>) {
  return <span className="text-xs text-muted" {...props} />
}

function GalleryCount(props: ComponentProps<'span'>) {
  return <span className="text-xs text-muted" {...props} />
}

function GalleryActions(props: ComponentProps<'div'>) {
  return <div className="flex items-center gap-1" {...props} />
}

function GalleryAvailableToggle(props: ComponentProps<typeof ToggleButton>) {
  return (
    <ToggleButton title="Available thumbnails" aria-label="Available thumbnails" {...props}>
      <ImageCheckIcon className="size-3.5" />
    </ToggleButton>
  )
}

function GalleryGroupToggle(props: ComponentProps<typeof ToggleButton>) {
  return (
    <ToggleButton title="Group thumbnails" aria-label="Group thumbnails" {...props}>
      <CalendarIcon className="size-3.5" />
    </ToggleButton>
  )
}

function GallerySave(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      title="Save gallery"
      aria-label="Save gallery"
      className={buttonSmIconGhost}
      {...props}
    >
      <DownloadIcon className="size-3.5" />
    </button>
  )
}

function GalleryClose(props: ComponentProps<'button'>) {
  return (
    <button type="button" aria-label="Close gallery panel" className={buttonSmIconGhost} {...props}>
      <CloseIcon className="size-4.5" />
    </button>
  )
}

function GalleryViewport(props: ComponentProps<'div'>) {
  return <div className="flex min-h-0 flex-1 items-start justify-center p-2 @container-size sm:p-3" {...props} />
}

function GalleryMessage(props: ComponentProps<'p'>) {
  return <p role="status" className="m-auto text-sm text-muted" {...props} />
}

function GalleryGrid({ gallery }: { gallery: YoutubeGalleryModel }) {
  const { attachCanvas } = gallery
  const layout = gallery.layout.value
  const tiles = gallery.tiles.value
  if (!layout)
    return <GalleryMessage>There are too many videos to display in one sheet.</GalleryMessage>

  const aspect = layout.width / layout.height

  return (
    <div className="relative" style={{ aspectRatio: aspect, width: `min(100%, ${100 * aspect}cqh)` }}>
      <canvas ref={attachCanvas} role="img" aria-label="Video thumbnail grid" className="block h-auto w-full" />
      {tiles.map((tile) => (
        <a
          key={`${tile.x},${tile.y}`}
          href={tile.url}
          target="_blank"
          rel="noreferrer"
          aria-label={tile.title || 'Open video on YouTube'}
          title={tile.title || 'Open video on YouTube'}
          className="absolute rounded-sm hover:bg-black/25 hover:ring-2 hover:ring-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          style={{
            left: `${100 * tile.x / layout.width}%`,
            top: `${100 * tile.y / layout.height}%`,
            width: `${100 * tile.width / layout.width}%`,
            height: `${100 * tile.height / layout.height}%`,
          }}
        />
      ))}
    </div>
  )
}
