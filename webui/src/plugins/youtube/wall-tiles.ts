import { parseYoutubeUrl, type HistoryItem } from '@his/core'
import type { GroupedWallLayout, GroupedWallBlock } from './wall-groups'
import type { WallLayout } from './thumb-wall-image'

const MAX_CONCURRENCY = 8

type FillOptions = {
  /** Pack only the thumbnails that loaded, keeping group labels and counts in place. */
  availableOnly?: boolean
  /** Aborting stops the workers; the returned promise still resolves with what was drawn. */
  signal: AbortSignal
}

export function fillFlatWall(
  canvas: HTMLCanvasElement,
  items: HistoryItem[],
  layout: WallLayout,
  { availableOnly = false, signal }: FillOptions,
): Promise<number> {
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(0)

  const ctx = context
  const { promise: done, resolve } = Promise.withResolvers<number>()
  const { cols, tileW, tileH, gap } = layout
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  let cursor = 0
  let drawn = 0

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--color-bg-3').trim() || '#333'
  for (let index = 0; index < items.length; index++) {
    const { x, y } = tilePosition(index)
    ctx.fillRect(x, y, tileW, tileH)
  }
  const workers = Math.min(MAX_CONCURRENCY, items.length)
  let active = workers
  if (workers === 0) resolve(0)
  for (let worker = 0; worker < workers; worker++) {
    fillTiles()
  }

  return done

  function tilePosition(index: number) {
    return {
      x: (index % cols) * (tileW + gap),
      y: Math.floor(index / cols) * (tileH + gap),
    }
  }

  async function fillTiles() {
    try {
      while (!signal.aborted && cursor < items.length) {
        const index = cursor++
        const id = parseYoutubeUrl(items[index].url)?.id
        if (!id) continue

        const bitmap = await loadThumbnail(id, variant, signal)
        if (!bitmap) continue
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
        trimTail()
        resolve(drawn)
      }
    }
  }

  // The filter shows no cells for videos without a thumbnail, tail included.
  function trimTail() {
    if (!availableOnly || signal.aborted) return
    for (let index = drawn; index < items.length; index++) {
      const { x, y } = tilePosition(index)
      ctx.clearRect(x, y, tileW, tileH)
    }
  }
}

/**
 * One sheet split into calendar blocks: a label and a shared-size tile grid per group.
 * Every slot is painted as a placeholder, so quiet groups keep empty cells.
 */
export function fillGroupedWall(
  canvas: HTMLCanvasElement,
  layout: GroupedWallLayout,
  { availableOnly = false, signal }: FillOptions,
): Promise<number> {
  const context = canvas.getContext('2d')
  if (!context) return Promise.resolve(0)

  const ctx = context
  const { promise: done, resolve } = Promise.withResolvers<number>()
  const { tileW, tileH, gap, labelH, labelSize, weekdaySize, weekdays, innerCols, innerRows, blocks } = layout
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  const style = getComputedStyle(canvas)
  const background = style.getPropertyValue('--color-bg-3').trim() || '#333'
  const muted = style.getPropertyValue('--color-muted').trim() || '#888'

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'top'

  if (weekdays) {
    ctx.font = `${weekdaySize}px ui-sans-serif, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.fillStyle = muted
    for (const day of weekdays)
      ctx.fillText(day.label, day.x + day.width / 2, 0)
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

  ctx.fillStyle = background
  for (const block of blocks) {
    for (let index = 0; index < innerCols * innerRows; index++) {
      const { x, y } = tilePosition(block, index)
      ctx.fillRect(x, y, tileW, tileH)
    }
  }

  const tiles: { block: GroupedWallBlock; index: number; id: string }[] = []
  for (const block of blocks) {
    block.items.forEach((item, index) => {
      const id = parseYoutubeUrl(item.url)?.id
      if (!id) return
      tiles.push({ block, index, id })
    })
  }

  const filled = new Map<GroupedWallBlock, number>()
  let cursor = 0
  let drawn = 0
  const workers = Math.min(MAX_CONCURRENCY, tiles.length)
  let active = workers
  if (workers === 0) {
    trimEmpty()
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
        const bitmap = await loadThumbnail(id, variant, signal)
        if (!bitmap) continue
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
        trimEmpty()
        resolve(drawn)
      }
    }
  }

  // The filter drops the empty cells of every group, tail included.
  function trimEmpty() {
    if (!availableOnly || signal.aborted) return
    for (const block of blocks) {
      const from = filled.get(block) ?? 0
      for (let index = from; index < innerCols * innerRows; index++) {
        const { x, y } = tilePosition(block, index)
        ctx.clearRect(x, y, tileW, tileH)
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
