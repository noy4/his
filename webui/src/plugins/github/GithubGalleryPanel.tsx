import { useId } from 'react'
import { parseGithubUrl } from '@his/core'
import { buttonSmIconGhost } from '@/components/ui/button'
import CloseIcon from '~icons/mdi/close'
import { GithubAvatar } from './Github.components'
import type { GithubGalleryModel } from './github-gallery.model'
import { githubGalleryLayout } from './github-gallery-layout'

export function GithubGalleryPanel({ gallery }: { gallery: GithubGalleryModel }) {
  const titleId = useId()
  const { attach, handleClose, handleBackdrop } = gallery.dialog

  return (
    <dialog ref={attach} aria-labelledby={titleId} onClose={handleClose} onClick={handleBackdrop}
      className="fixed inset-0 m-auto h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-h-none max-w-none overflow-hidden rounded-lg border bg-bg-2 text-text shadow-2xl backdrop:bg-black/40 sm:h-[calc(100%-2rem)] sm:w-[calc(100%-2rem)]">
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between px-4 pt-3 pb-1">
          <h2 id={titleId} className="text-xs font-semibold tracking-wide text-muted">Repo gallery</h2>
          <button type="button" aria-label="Close gallery panel" className={buttonSmIconGhost} onClick={gallery.dialog.close}><CloseIcon className="size-4.5" /></button>
        </header>
        <div className="flex min-h-0 flex-1 items-start justify-center overflow-hidden p-2 @container-size sm:p-3">
          {gallery.status.value === 'loading' && <p role="status" className="m-auto text-sm text-muted">Loading repositories…</p>}
          {gallery.status.value === 'error' && <p role="status" className="m-auto text-sm text-muted">Could not load repositories.</p>}
          {gallery.status.value === 'ready' && (gallery.items.value.length === 0
            ? <p role="status" className="m-auto text-sm text-muted">No repositories in this period.</p>
            : <GithubGalleryGrid gallery={gallery} />)}
        </div>
      </div>
    </dialog>
  )
}

function GithubGalleryGrid({ gallery }: { gallery: GithubGalleryModel }) {
  const entries = gallery.items.value.flatMap((item) => {
    const info = parseGithubUrl(item.url)
    return info?.repo ? [{ item, info }] : []
  })
  if (entries.length === 0) return <p role="status" className="m-auto text-sm text-muted">No repositories in this period.</p>
  const { cols, rows, aspect } = githubGalleryLayout(entries.length)
  return (
    <div className="grid max-w-full gap-px" style={{ aspectRatio: aspect, width: `min(100%, 900px, ${100 * aspect}cqh)`, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
      {entries.map(({ item, info }) => (
        <a key={item.id} href={item.url} target="_blank" rel="noreferrer" aria-label={`${info.owner}/${info.repo}`} title={`${info.owner}/${info.repo}`} className="@container flex min-h-0 min-w-0 items-center overflow-hidden rounded-sm bg-bg-2 text-text no-underline hover:bg-bg-3 focus-visible:outline-2 focus-visible:outline-primary">
          <div className="flex w-full min-w-0 items-center gap-[4cqw] px-[5cqw]">
            <GithubAvatar owner={info.owner} size={48} className="h-auto w-[22cqw]" />
            <span className="grid min-w-0 leading-tight" style={{ fontSize: '7cqw' }}>
              <span className="truncate">{info.repo}</span>
              <span className="truncate text-muted">{info.owner}</span>
            </span>
          </div>
        </a>
      ))}
    </div>
  )
}
