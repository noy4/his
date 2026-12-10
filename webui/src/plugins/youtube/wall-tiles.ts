import { parseYoutubeUrl, type HistoryItem } from '@his/core'
import type { GroupedWallLayout, GroupedWallBlock } from './wall-groups'
import type { WallLayout } from './thumb-wall-image'
import type { SheetFrame } from './wall-metrics'

const MAX_CONCURRENCY = 8

type FillOptions = {
  /** Pack only the thumbnails that loaded, keeping group labels and counts in place. */
  availableOnly?: boolean
  /** Printed in the sheet's top margin. */
  title: string
  /** Aborting stops the workers; the returned promise still resolves with what was drawn. */
  signal: AbortSignal
  onTile?: (tile: WallTile) => void
}

export type WallTile = { x: number; y: number; width: number; height: number; url: string; title: string }

type Tile<Group> = { item: HistoryItem; index: number; group: Group }
type Point = { x: number; y: number }

type TileFillOptions<Group> = {
  ctx: CanvasRenderingContext2D
  tileW: number
  tileH: number
  cell: string
  availableOnly: boolean
  signal: AbortSignal
  onTile?: (tile: WallTile) => void
  tilePosition: (tile: Tile<Group>, index: number) => Point
}

export async function fillFlatWall(
  canvas: HTMLCanvasElement,
  items: HistoryItem[],
  layout: WallLayout,
  { availableOnly = false, title, signal, onTile }: FillOptions,
): Promise<number> {
  const { ctx, cell } = prepareSheet(canvas, layout.frame, title)
  const { cols, tileW, tileH, gap, frame } = layout
  const tiles = items.map((item, index) => ({ item, index, group: null }))

  return fillTiles(tiles, {
    ctx, cell, tileW, tileH, availableOnly, signal, onTile,
    tilePosition: (_tile, index) => ({
      x: frame.pad + (index % cols) * (tileW + gap),
      y: frame.pad + frame.titleH + Math.floor(index / cols) * (tileH + gap),
    }),
  })
}

/**
 * One sheet split into calendar blocks: a label and a shared-size tile grid per group.
 * Missing thumbnails are marked only after loading fails.
 */
export async function fillGroupedWall(
  canvas: HTMLCanvasElement,
  layout: GroupedWallLayout,
  { availableOnly = false, title, signal, onTile }: FillOptions,
): Promise<number> {
  const { ctx, cell, muted } = prepareSheet(canvas, layout.frame, title)
  const { tileW, tileH, gap, labelH, labelSize, weekdaySize, weekdays, innerCols, blocks } = layout

  if (weekdays) {
    ctx.font = `500 ${weekdaySize}px ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = muted
    for (const day of weekdays)
      ctx.fillText(day.label, day.x + day.width / 2, day.y)
    ctx.textAlign = 'start'
  }

  ctx.font = `500 ${labelSize}px ui-sans-serif, system-ui, sans-serif`
  ctx.fillStyle = muted
  for (const block of blocks)
    ctx.fillText(
      block.items.length > 0 ? `${block.label} (${block.items.length})` : block.label,
      block.x,
      block.y,
    )

  const tiles: Tile<GroupedWallBlock>[] = blocks.flatMap((group) =>
    group.items.map((item, index) => ({ item, index, group })),
  )
  return fillTiles(tiles, {
    ctx, cell, tileW, tileH, availableOnly, signal, onTile,
    tilePosition: ({ group }, index) => ({
      x: group.x + (index % innerCols) * (tileW + gap),
      y: group.y + labelH + Math.floor(index / innerCols) * (tileH + gap),
    }),
  })
}

function prepareSheet(canvas: HTMLCanvasElement, frame: SheetFrame, title: string) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create canvas context')

  const style = getComputedStyle(canvas)
  const page = style.getPropertyValue('--color-wall-bg').trim() || '#000'
  const cell = style.getPropertyValue('--color-bg-3').trim() || '#333'
  const titleColor = style.getPropertyValue('--color-wall-title').trim() || '#f5f5f5'
  const muted = style.getPropertyValue('--color-wall-label').trim() || '#c4c4c4'
  ctx.fillStyle = page
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'top'
  ctx.font = `600 ${frame.titleSize}px ui-sans-serif, system-ui, sans-serif`
  ctx.fillStyle = titleColor
  ctx.fillText(title, frame.pad, frame.pad)
  return { ctx, cell, muted }
}

async function fillTiles<Group>(tiles: Tile<Group>[], {
  ctx, tileW, tileH, cell, availableOnly, signal, onTile, tilePosition,
}: TileFillOptions<Group>): Promise<number> {
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  const filled = new Map<Group, number>()
  let cursor = 0
  let drawn = 0
  let failed = false
  let next = 0
  const pending = new Map<number, { tile: Tile<Group>; id: string | undefined; bitmap: ImageBitmap | null }>()

  try {
    await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, tiles.length) }, () => worker()))
  } finally {
    for (const { bitmap } of pending.values()) bitmap?.close()
    pending.clear()
  }
  return drawn

  function flush() {
    while (pending.has(next) && !signal.aborted && !failed) {
      const { tile, id, bitmap } = pending.get(next)!
      pending.delete(next++)
      if (!bitmap) continue
      try {
        const slot = filled.get(tile.group) ?? 0
        filled.set(tile.group, slot + 1)
        drawn++
        const { x, y } = tilePosition(tile, slot)
        drawCover(ctx, bitmap, x, y, tileW, tileH)
        if (id) onTile?.({ x, y, width: tileW, height: tileH, url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`, title: tile.item.title })
      } finally {
        bitmap.close()
      }
    }
  }

  async function worker() {
    try {
      while (!signal.aborted && !failed && cursor < tiles.length) {
        const position = cursor++
        const tile = tiles[position]
        const id = parseYoutubeUrl(tile.item.url)?.id
        const bitmap = id ? await loadThumbnail(id, variant, signal) : null
        if (availableOnly) {
          if (signal.aborted || failed) { bitmap?.close(); return }
          pending.set(position, { tile, id, bitmap })
          flush()
          continue
        }
        if (!bitmap) {
          if (!availableOnly && !signal.aborted && !failed) {
            const { x, y } = tilePosition(tile, tile.index)
            ctx.fillStyle = cell
            ctx.fillRect(x, y, tileW, tileH)
            if (id) onTile?.({ x, y, width: tileW, height: tileH, url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`, title: tile.item.title })
          }
          continue
        }
        try {
          if (signal.aborted || failed) return
          const slot = tile.index
          drawn += 1
          const { x, y } = tilePosition(tile, slot)
          drawCover(ctx, bitmap, x, y, tileW, tileH)
          if (id) onTile?.({ x, y, width: tileW, height: tileH, url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`, title: tile.item.title })
        } finally {
          bitmap.close()
        }
      }
    } catch (error) {
      failed = true
      throw error
    }
  }
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  x: number,
  y: number,
  tileW: number,
  tileH: number,
) {
  const scale = Math.max(tileW / bitmap.width, tileH / bitmap.height)
  const sourceW = tileW / scale
  const sourceH = tileH / scale
  ctx.drawImage(bitmap, (bitmap.width - sourceW) / 2, (bitmap.height - sourceH) / 2,
    sourceW, sourceH, x, y, tileW, tileH)
}

async function loadThumbnail(id: string, variant: string, signal: AbortSignal): Promise<ImageBitmap | null> {
  try {
    const response = await fetch(`https://i.ytimg.com/vi/${id}/${variant}.jpg`, { signal })
    if (!response.ok) return null
    return await createImageBitmap(await response.blob())
  } catch {
    return null
  }
}
