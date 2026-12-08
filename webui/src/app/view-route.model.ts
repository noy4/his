import { signal, type Signal } from '@preact/signals-react'
import { resolveView, viewHash } from '@/lib/hash-route'

export interface ViewRouteOptions {
  /** view names the URL hash may select */
  views?: string[]
  /** view shown when the hash is empty or names an unknown view */
  defaultView: string
}

/**
 * Keeps the selected view in sync with the URL hash.
 * AppModel holds one so the app shell only talks to the route, not to `window.location`.
 */
export class ViewRouteModel {
  readonly view: Signal<string>
  readonly #views: string[]
  readonly #defaultView: string

  // stable reference, so subscribe() and its cleanup remove the same listener
  readonly #apply = (): void => {
    this.view.value = resolveView(window.location.hash, this.#views, this.#defaultView)
    this.#normalizeDefault()
  }

  constructor({ views = [], defaultView }: ViewRouteOptions) {
    this.#views = views
    this.#defaultView = defaultView
    this.view = signal(defaultView)
    this.#apply()
  }

  // nav click: update the signal now and mirror it into the hash;
  // #apply picks it back up after a reload or back/forward
  set(next: string): void {
    this.view.value = next
    const hash = next === this.#defaultView ? '' : viewHash(next)
    if (window.location.hash === hash) return
    if (hash === '') {
      // pushState drops the fragment without leaving a trailing '#'
      history.pushState(null, '', window.location.pathname + window.location.search)
      return
    }
    window.location.hash = hash
  }

  // '#/dashboard' is the same view as the bare URL, so keep only the bare URL
  #normalizeDefault(): void {
    if (window.location.hash !== viewHash(this.#defaultView)) return
    history.replaceState(null, '', window.location.pathname + window.location.search)
  }

  // useModel calls this on mount and the returned function on unmount
  subscribe(): () => void {
    window.addEventListener('hashchange', this.#apply)
    return () => window.removeEventListener('hashchange', this.#apply)
  }
}
