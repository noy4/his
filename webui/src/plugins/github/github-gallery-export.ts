import dayjs from 'dayjs'
import type { GalleryPeriod } from '../youtube/wall-groups'
import { downloadCanvas } from '../youtube/wall-export'
import { wallFormat } from '../youtube/thumb-wall-image'
import { fitsSheet, sheetFrame, TILE_TIERS } from '../youtube/wall-metrics'
import { githubGalleryLayout, githubGroupedGalleryLayout, type GalleryEntry } from './github-gallery-layout'

type ExportOptions = { entries: GalleryEntry[]; period: GalleryPeriod; grouped: boolean }
type Rect = { x: number; y: number; width: number; height: number }

type ExportLayout = {
  width: number
  height: number
  frame: { pad: number; titleSize: number }
  tiles: { entry: GalleryEntry; rect: Rect }[]
  labels: { text: string; x: number; y: number; size: number; align?: CanvasTextAlign }[]
}

export function galleryExportLayout({ entries, period, grouped }: ExportOptions): ExportLayout | null {
  if (!entries.length) return null
  if (grouped) {
    const layout = githubGroupedGalleryLayout(entries, period)
    if (!layout) return null
    const number = (value: string) => parseFloat(value) / 100
    const point = (style: { left: string; top: string; fontSize: string }) => ({
      x: number(style.left) * layout.width,
      y: number(style.top) * layout.height,
      size: number(style.fontSize) * layout.width,
    })
    return {
      width: layout.width, height: layout.height, frame: layout.frame,
      labels: [
        ...(layout.weekdays ?? []).map((day) => ({ text: day.label, ...point(day.style), align: 'center' as const })),
        ...layout.blocks.map((block) => ({ text: `${block.label}${block.count ? ` (${block.count})` : ''}`, ...point(block.style) })),
      ],
      tiles: layout.blocks.flatMap((block) => block.tiles.map(({ entry, style }) => ({
        entry,
        rect: { x: number(style.left) * layout.width, y: number(style.top) * layout.height, width: number(style.width) * layout.width, height: number(style.height) * layout.height },
      }))),
    }
  }
  const { cols, rows } = githubGalleryLayout(entries.length)
  for (const tileW of TILE_TIERS) {
    const tileH = tileW / 2
    const gap = Math.max(1, Math.round(tileW / 100))
    const contentWidth = cols * tileW + (cols - 1) * gap
    const frame = sheetFrame(tileW, contentWidth)
    const width = contentWidth + 2 * frame.pad
    const height = rows * tileH + (rows - 1) * gap + 2 * frame.pad + frame.titleH
    if (!fitsSheet(width, height)) continue
    return {
      width, height, frame, labels: [],
      tiles: entries.map((entry, index) => ({ entry, rect: {
        x: frame.pad + (index % cols) * (tileW + gap),
        y: frame.pad + frame.titleH + Math.floor(index / cols) * (tileH + gap),
        width: tileW, height: tileH,
      } })),
    }
  }
  return null
}

export function githubGalleryFileName({ period, grouped }: Pick<ExportOptions, 'period' | 'grouped'>, ext: string): string {
  const scope = period.mode === 'month' ? period.month : period.mode === 'year' ? period.year : `all-${dayjs().format('YYYY-MM')}`
  return `his-github-${scope}${grouped ? '-grouped' : ''}.${ext}`
}

export function githubGalleryTitle(period: GalleryPeriod, count: number): string {
  const label = period.mode === 'month' ? dayjs(`${period.month}-01`).format('MMM YYYY') : period.mode === 'year' ? period.year : 'All time'
  return `${label} (${count} ${count === 1 ? 'repo' : 'repos'})`
}

function avatar(owner: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = `https://github.com/${encodeURIComponent(owner)}.png?size=96`
  })
}

function truncated(ctx: CanvasRenderingContext2D, value: string, width: number): string {
  if (ctx.measureText(value).width <= width) return value
  let text = value
  while (text && ctx.measureText(`${text}…`).width > width) text = text.slice(0, -1)
  return text ? `${text}…` : ''
}

export async function exportGithubGallery(options: ExportOptions): Promise<boolean> {
  const layout = galleryExportLayout(options)
  if (!layout) throw new Error('Gallery is too large to save')
  const canvas = document.createElement('canvas')
  canvas.width = layout.width
  canvas.height = layout.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create canvas')
  const css = getComputedStyle(document.documentElement)
  const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  const background = color('--color-wall-bg', '#000')
  const titleColor = color('--color-wall-title', '#fff')
  const labelColor = color('--color-wall-label', '#aaa')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, layout.width, layout.height)
  ctx.textBaseline = 'top'
  ctx.fillStyle = titleColor
  ctx.font = `600 ${layout.frame.titleSize}px system-ui, sans-serif`
  ctx.fillText(githubGalleryTitle(options.period, options.entries.length), layout.frame.pad, layout.frame.pad)
  ctx.fillStyle = labelColor
  for (const label of layout.labels) {
    ctx.font = `500 ${label.size}px system-ui, sans-serif`
    ctx.textAlign = label.align ?? 'start'
    ctx.fillText(label.text, label.x, label.y)
  }
  ctx.textAlign = 'start'
  const owners = [...new Set(options.entries.map((entry) => entry.owner))]
  const images = new Map<string, HTMLImageElement | null>()
  let next = 0
  await Promise.all(Array.from({ length: Math.min(8, owners.length) }, async () => {
    while (next < owners.length) {
      const owner = owners[next++]
      images.set(owner, await avatar(owner))
    }
  }))
  for (const { entry, rect } of layout.tiles) {
    const { x, y, width, height } = rect
    const size = width * 0.22
    const ix = x + width * 0.05
    const iy = y + (height - size) / 2
    ctx.save()
    ctx.beginPath()
    ctx.arc(ix + size / 2, iy + size / 2, size / 2, 0, Math.PI * 2)
    ctx.clip()
    const image = images.get(entry.owner)
    if (image) ctx.drawImage(image, ix, iy, size, size)
    else { ctx.fillStyle = labelColor; ctx.fillRect(ix, iy, size, size) }
    ctx.restore()
    const fontSize = width * 0.07
    const tx = x + width * 0.31
    const maxWidth = width * 0.64
    ctx.font = `${fontSize}px system-ui, sans-serif`
    ctx.fillStyle = titleColor
    ctx.fillText(truncated(ctx, entry.repo, maxWidth), tx, y + height / 2 - fontSize * 1.1)
    ctx.fillStyle = labelColor
    ctx.fillText(truncated(ctx, entry.owner, maxWidth), tx, y + height / 2 + fontSize * 0.1)
  }
  const format = wallFormat(layout)
  downloadCanvas(canvas, githubGalleryFileName(options, format.ext), format)
  return [...images.values()].some((image) => !image)
}
