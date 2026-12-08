// View <-> URL hash. The hash carries one path segment, so a nested path such as
// '#/youtube/list' still resolves to 'youtube' and can grow later.

/** '#/youtube' → 'youtube', '#/youtube/list' → 'youtube', '#' or '' → null */
export function viewFromHash(hash: string): string | null {
  const path = hash.replace(/^#\/?/, '')
  const [segment] = path.split('/')
  if (segment === undefined || segment === '') return null
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

export function viewHash(name: string): string {
  return `#/${encodeURIComponent(name)}`
}

/** hash → the view it names when it is in `views`, else `fallback` */
export function resolveView(hash: string, views: string[], fallback: string): string {
  const name = viewFromHash(hash)
  return name !== null && views.includes(name) ? name : fallback
}
