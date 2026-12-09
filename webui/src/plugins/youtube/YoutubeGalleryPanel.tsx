import { useId, type ComponentProps, type MouseEvent } from 'react'
import { buttonSmIconGhost } from '@/components/ui/button'
import { fmtNum } from '@/lib/format'
import CloseIcon from '~icons/mdi/close'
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
            <GalleryTitle id={titleId}>Watched videos</GalleryTitle>
            {status === 'ready' && <GalleryDescription>{fmtNum(items.length)} videos</GalleryDescription>}
          </GalleryHeading>
          <GalleryClose onClick={gallery.close} />
        </GalleryHeader>
        <GalleryViewport>
          {status === 'loading' && <GalleryMessage>Loading videos…</GalleryMessage>}
          {status === 'error' && <GalleryMessage>Could not load videos.</GalleryMessage>}
          {status === 'ready' && (items.length === 0
            ? <GalleryMessage>No videos in this period.</GalleryMessage>
            : <GalleryGrid gallery={gallery} />)}
        </GalleryViewport>
      </GalleryContent>
    </GalleryDialog>
  )
}

// --- components ---

export function YoutubeGalleryTrigger({ onClick }: Pick<ComponentProps<'button'>, 'onClick'>) {
  return (
    <button
      type="button"
      title="Open gallery panel"
      aria-label="Open gallery panel"
      aria-haspopup="dialog"
      className={buttonSmIconGhost}
      onClick={onClick}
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
      {...props}
      className="fixed inset-0 m-auto h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-h-none max-w-none overflow-hidden rounded-lg border bg-bg-2 text-text shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm motion-safe:transition-opacity motion-safe:duration-100 motion-safe:ease-out motion-safe:starting:open:opacity-0 sm:h-[calc(100%-2rem)] sm:w-[calc(100%-2rem)]"
      onClick={handleClick}
    />
  )
}

function GalleryContent(props: ComponentProps<'div'>) {
  return <div {...props} className="flex h-full flex-col" />
}

function GalleryHeader(props: ComponentProps<'header'>) {
  return <header {...props} className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-1" />
}

function GalleryHeading(props: ComponentProps<'div'>) {
  return <div {...props} className="flex items-baseline gap-2" />
}

function GalleryTitle(props: ComponentProps<'h2'>) {
  return <h2 {...props} className="text-xs font-semibold tracking-wide text-muted" />
}

function GalleryDescription(props: ComponentProps<'span'>) {
  return <span {...props} className="text-xs text-muted" />
}

function GalleryClose({ onClick }: Pick<ComponentProps<'button'>, 'onClick'>) {
  return (
    <button type="button" aria-label="Close gallery panel" className={buttonSmIconGhost} onClick={onClick}>
      <CloseIcon className="size-4.5" />
    </button>
  )
}

function GalleryViewport(props: ComponentProps<'div'>) {
  return <div {...props} className="flex min-h-0 flex-1 items-center justify-center p-2 @container-size sm:p-3" />
}

function GalleryMessage({ children }: Pick<ComponentProps<'p'>, 'children'>) {
  return <p role="status" className="text-sm text-muted">{children}</p>
}

function GalleryGrid({ gallery }: { gallery: YoutubeGalleryModel }) {
  const { attachCanvas } = gallery
  const layout = gallery.layout.value

  if (!layout) return <GalleryMessage>There are too many videos to display in one sheet.</GalleryMessage>

  const aspect = layout.width / layout.height

  return (
    <canvas
      ref={attachCanvas}
      role="img"
      aria-label="Video thumbnail grid"
      className="h-auto"
      style={{ aspectRatio: aspect, width: `min(100%, ${100 * aspect}cqh)` }}
    />
  )
}
