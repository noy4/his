import { parseYoutubeUrl, type HistoryItem } from '@his/core'
import type { GroupedWallLayout, GroupedWallBlock } from './wall-groups'
import type { WallLayout } from './thumb-wall-image'

const MAX_CONCURRENCY = 8

type FillOptions = {
  /** Pack only the thumbnails that loaded, keeping group labels and counts in place. */
  availableOnly?: boolean
  /** Printed in the sheet's top margin. */
  title: string
  /** Aborting stops the workers; the returned promise still resolves with what was drawn. */
  signal: AbortSignal
}

export function fillFlatWall(
  canvas: HTMLCanvasElement,
  items: HistoryItem[],
  layout: WallLayout,
  { availableOnly = false, title, signal }: FillOptions,
): Promise<number> {
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(0)

  const ctx = context
  const { promise: done, resolve } = Promise.withResolvers<number>()
  const { cols, tileW, tileH, gap, frame } = layout
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  const style = getComputedStyle(canvas)
  const page = style.getPropertyValue('--color-bg-2').trim() || '#151a23'
  const cell = style.getPropertyValue('--color-bg-3').trim() || '#333'
  const muted = style.getPropertyValue('--color-muted').trim() || '#888'
  let cursor = 0
  let drawn = 0

  ctx.fillStyle = page
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'top'
  ctx.font = `600 ${frame.titleSize}px ui-sans-serif, system-ui, sans-serif`
  ctx.fillStyle = muted
  ctx.fillText(title, frame.pad, frame.pad)

  const workers = Math.min(MAX_CONCURRENCY, items.length)
  let active = workers
  if (workers === 0) resolve(0)
  for (let worker = 0; worker < workers; worker++) {
    fillTiles()
  }

  return done

  function tilePosition(index: number) {
    return {
      x: frame.pad + (index % cols) * (tileW + gap),
      y: frame.pad + frame.titleH + Math.floor(index / cols) * (tileH + gap),
    }
  }

  async function fillTiles() {
    try {
      while (!signal.aborted && cursor < items.length) {
        const index = cursor++
        const id = parseYoutubeUrl(items[index].url)?.id
        const bitmap = id ? await loadThumbnail(id, variant, signal) : null
        if (!bitmap) {
          if (!availableOnly && !signal.aborted) {
            const { x, y } = tilePosition(index)
            ctx.fillStyle = cell
            ctx.fillRect(x, y, tileW, tileH)
          }
          continue
        }
        try {
          if (signal.aborted) return
          const slot = availableOnly ? drawn : index
          drawn += 1
          const { x, y } = tilePosition(slot)
          drawCover(ctx, bitmap, x, y, tileW, tileH)
        } finally {
          bitmap.close()
        }
      }
    } finally {
      active -= 1
      if (active === 0) {
        resolve(drawn)
      }
    }
  }
}

/**
 * One sheet split into calendar blocks: a label and a shared-size tile grid per group.
 * Missing thumbnails are marked only after loading fails.
 */
export function fillGroupedWall(
  canvas: HTMLCanvasElement,
  layout: GroupedWallLayout,
  { availableOnly = false, title, signal }: FillOptions,
): Promise<number> {
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(0)

  const ctx = context
  const { promise: done, resolve } = Promise.withResolvers<number>()
  const { tileW, tileH, gap, labelH, labelSize, weekdaySize, weekdays, innerCols, blocks, frame } = layout
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  const style = getComputedStyle(canvas)
  const page = style.getPropertyValue('--color-bg-2').trim() || '#151a23'
  const background = style.getPropertyValue('--color-bg-3').trim() || '#333'
  const muted = style.getPropertyValue('--color-muted').trim() || '#888'

  ctx.fillStyle = page
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'top'
  ctx.font = `600 ${frame.titleSize}px ui-sans-serif, system-ui, sans-serif`
  ctx.fillStyle = muted
  ctx.fillText(title, frame.pad, frame.pad)

  if (weekdays) {
    ctx.font = `${weekdaySize}px ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = muted
    for (const day of weekdays)
      ctx.fillText(day.label, day.x + day.width / 2, day.y)
    ctx.textAlign = 'start'
  }

  ctx.font = `${labelSize}px ui-sans-serif, system-ui, sans-serif`
  ctx.fillStyle = muted
  for (const block of blocks)
    ctx.fillText(
      block.items.length > 0 ? `${block.label} (${block.items.length})` : block.label,
      block.x,
      block.y,
    )

  const tiles: { block: GroupedWallBlock; index: number; id: string | undefined }[] = []
  for (const block of blocks) {
    block.items.forEach((item, index) => {
      const id = parseYoutubeUrl(item.url)?.id
      tiles.push({ block, index, id })
    })
  }

  const filled = new Map<GroupedWallBlock, number>()
  let cursor = 0
  let drawn = 0
  const workers = Math.min(MAX_CONCURRENCY, tiles.length)
  let active = workers
  if (workers === 0) {
    resolve(0)
  }
  for (let worker = 0; worker < workers; worker++) {
    fillTiles()
  }

  return done

  function tilePosition(block: GroupedWallBlock, index: number) {
    return {
      x: block.x + (index % innerCols) * (tileW + gap),
      y: block.y + labelH + Math.floor(index / innerCols) * (tileH + gap),
    }
  }

  async function fillTiles() {
    try {
      while (!signal.aborted && cursor < tiles.length) {
        const { block, index, id } = tiles[cursor++]
        const bitmap = id ? await loadThumbnail(id, variant, signal) : null
        if (!bitmap) {
          if (!availableOnly && !signal.aborted) {
            const { x, y } = tilePosition(block, index)
            ctx.fillStyle = background
            ctx.fillRect(x, y, tileW, tileH)
          }
          continue
        }
        try {
          if (signal.aborted) return
          const slot = availableOnly ? filled.get(block) ?? 0 : index
          if (availableOnly) filled.set(block, slot + 1)
          drawn += 1
          const { x, y } = tilePosition(block, slot)
          drawCover(ctx, bitmap, x, y, tileW, tileH)
        } finally {
          bitmap.close()
        }
      }
    } finally {
      active -= 1
      if (active === 0) {
        resolve(drawn)
      }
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
