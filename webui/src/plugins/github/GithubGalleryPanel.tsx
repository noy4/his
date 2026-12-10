import { useId } from 'react'
import { parseGithubUrl } from '@his/core'
import { buttonSmIconGhost } from '@/components/ui/button'
import CloseIcon from '~icons/mdi/close'
import { GithubAvatar } from './Github.components'
import type { GithubGalleryModel } from './github-gallery.model'

export function GithubGalleryPanel({ gallery }: { gallery: GithubGalleryModel }) {
  const titleId = useId()
  const { attach, handleClose, handleBackdrop } = gallery.dialog

  return (
    <dialog ref={attach} aria-labelledby={titleId} onClose={handleClose} onClick={handleBackdrop}
      className="fixed inset-0 m-auto h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] max-h-none max-w-none overflow-hidden rounded-lg border bg-bg-2 text-text shadow-2xl backdrop:bg-black/40 sm:h-[calc(100%-2rem)] sm:w-[calc(100%-2rem)]">
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between px-4 pt-3 pb-1">
          <h2 id={titleId} className="text-xs font-semibold tracking-wide text-muted">Repository gallery</h2>
          <button type="button" aria-label="Close gallery panel" className={buttonSmIconGhost} onClick={gallery.dialog.close}><CloseIcon className="size-4.5" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-auto p-4">
          {gallery.status.value === 'loading' && <p role="status" className="text-sm text-muted">Loading repositories…</p>}
          {gallery.status.value === 'error' && <p role="status" className="text-sm text-muted">Could not load repositories.</p>}
          {gallery.status.value === 'ready' && (gallery.items.value.length === 0
            ? <p role="status" className="text-sm text-muted">No repositories in this period.</p>
            : <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
              {gallery.items.value.map((item) => {
                const info = parseGithubUrl(item.url)
                if (!info?.repo) return null
                return <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 rounded-lg border border-border p-3 text-sm text-text no-underline hover:bg-bg-3">
                  <GithubAvatar owner={info.owner} size={32} />
                  <span className="min-w-0 truncate">{info.owner}/{info.repo}</span>
                </a>
              })}
            </div>)}
        </div>
      </div>
    </dialog>
  )
}
