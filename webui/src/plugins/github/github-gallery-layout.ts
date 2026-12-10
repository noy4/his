export function githubGalleryLayout(count: number) {
  const cols = Math.max(1, Math.min(count, Math.ceil(Math.sqrt(count * 8 / 9))))
  const rows = Math.ceil(count / cols)
  return { cols, rows, aspect: cols * 2 / rows }
}
