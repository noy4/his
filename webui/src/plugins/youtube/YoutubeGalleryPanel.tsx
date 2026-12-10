import type { ComponentProps } from 'react'
import { buttonSmIconGhost } from '@/components/ui/button'
import { ToggleButton } from '@/components/ui/toggle-button'
import CalendarIcon from '~icons/mdi/calendar-month-outline'
import DownloadIcon from '~icons/mdi/download-outline'
import ImageCheckIcon from '~icons/mdi/image-check'
import { Card } from '@/components/ui/card'
import type { YoutubeGalleryModel } from './youtube-gallery.model'

export function YoutubeGalleryPanel({ gallery }: { gallery: YoutubeGalleryModel }) {
  const status = gallery.status.value
  const items = gallery.items.value

  return (
    <Card className="mt-4">
      <GalleryContent>
        <GalleryHeader>
          <GalleryTitle>Video gallery</GalleryTitle>
          <GalleryActions>
            <GalleryAvailableToggle pressed={gallery.availableOnly.value} onClick={gallery.toggleAvailable} />
            <GalleryGroupToggle pressed={gallery.grouped.value} onClick={gallery.toggleGrouped} />
            <GallerySave disabled={!gallery.wall.canSave.value} onClick={gallery.wall.save} />
          </GalleryActions>
        </GalleryHeader>
        <GalleryViewport>
          {status === 'loading' && <GalleryMessage>Loading videos…</GalleryMessage>}
          {status === 'error' && <GalleryMessage>Could not load videos.</GalleryMessage>}
          {status === 'draw-error' && <GalleryMessage>Could not draw gallery.</GalleryMessage>}
          {status === 'ready' && (items.length === 0
            ? <GalleryMessage>No videos in {gallery.periodLabel.value}.</GalleryMessage>
            : <GalleryGrid gallery={gallery} />)}
        </GalleryViewport>
      </GalleryContent>
    </Card>
  )
}

// --- components ---

function GalleryContent(props: ComponentProps<'div'>) {
  return <div className="flex h-full flex-col" {...props} />
}

function GalleryHeader(props: ComponentProps<'header'>) {
  return <header className="flex shrink-0 items-center justify-between gap-3 pb-3" {...props} />
}

function GalleryTitle(props: ComponentProps<'h2'>) {
  return <h2 className="text-xs font-semibold tracking-wide text-muted" {...props} />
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

function GalleryViewport(props: ComponentProps<'div'>) {
  return <div className="flex min-h-32 items-start justify-center overflow-hidden @container" {...props} />
}

function GalleryMessage(props: ComponentProps<'p'>) {
  return <p role="status" className="m-auto text-sm text-muted" {...props} />
}

function GalleryGrid({ gallery }: { gallery: YoutubeGalleryModel }) {
  const { attachCanvas } = gallery.wall
  const layout = gallery.wall.layout.value
  const tiles = gallery.wall.tiles.value
  if (!layout)
    return <GalleryMessage>There are too many videos to display in one sheet.</GalleryMessage>

  const aspect = layout.width / layout.height

  return (
    <div className="relative w-full overflow-hidden rounded-lg" style={{ aspectRatio: aspect }}>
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
