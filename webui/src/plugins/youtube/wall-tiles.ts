import { parseYoutubeUrl, type HistoryItem } from '@his/core'
import type { GroupedWallLayout, GroupedWallBlock } from './wall-groups'
import type { WallLayout } from './thumb-wall-image'

const MAX_CONCURRENCY = 8

export function fillFlatWall(canvas: HTMLCanvasElement, items: HistoryItem[], layout: WallLayout) {
  const context = canvas.getContext('2d')
  if (!context) return

  const ctx = context
  const controller = new AbortController()
  const { signal } = controller
  const { cols, tileW, tileH, gap } = layout
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  let cursor = 0

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--color-bg-3').trim() || '#333'
  for (let index = 0; index < items.length; index++) {
    const { x, y } = tilePosition(index)
    ctx.fillRect(x, y, tileW, tileH)
  }
  for (let worker = 0; worker < Math.min(MAX_CONCURRENCY, items.length); worker++) {
    fillTiles()
  }

  return () => controller.abort()

  function tilePosition(index: number) {
    return {
      x: (index % cols) * (tileW + gap),
      y: Math.floor(index / cols) * (tileH + gap),
    }
  }

  async function fillTiles() {
    while (!signal.aborted && cursor < items.length) {
      const index = cursor++
      const id = parseYoutubeUrl(items[index].url)?.id
      if (!id) continue

      const bitmap = await loadThumbnail(id, variant, signal)
      if (!bitmap) continue
      try {
        if (signal.aborted) return
        const { x, y } = tilePosition(index)
        drawCover(ctx, bitmap, x, y, tileW, tileH)
      } finally {
        bitmap.close()
      }
    }
  }
}

/**
 * One sheet split into calendar blocks: a label and a shared-size tile grid per group.
 * Every slot is painted as a placeholder, so quiet groups keep empty cells.
 */
export function fillGroupedWall(canvas: HTMLCanvasElement, layout: GroupedWallLayout) {
  const context = canvas.getContext('2d')
  if (!context) return

  const ctx = context
  const controller = new AbortController()
  const { signal } = controller
  const { tileW, tileH, gap, labelH, labelSize, innerCols, innerRows, blocks } = layout
  const variant = tileW >= 240 ? 'mqdefault' : 'default'
  const style = getComputedStyle(canvas)
  const background = style.getPropertyValue('--color-bg-3').trim() || '#333'
  const muted = style.getPropertyValue('--color-muted').trim() || '#888'

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.textBaseline = 'top'
  ctx.font = `${labelSize}px ui-sans-serif, system-ui, sans-serif`

  ctx.fillStyle = muted
  for (const block of blocks)
    ctx.fillText(`${block.label} (${block.items.length})`, block.x, block.y)

  ctx.fillStyle = background
  for (const block of blocks) {
    for (let index = 0; index < innerCols * innerRows; index++) {
      const { x, y } = tilePosition(block, index)
      ctx.fillRect(x, y, tileW, tileH)
    }
  }

  const tiles: { x: number; y: number; id: string }[] = []
  for (const block of blocks) {
    block.items.forEach((item, index) => {
      const id = parseYoutubeUrl(item.url)?.id
      if (!id) return
      const { x, y } = tilePosition(block, index)
      tiles.push({ x, y, id })
    })
  }

  let cursor = 0
  for (let worker = 0; worker < Math.min(MAX_CONCURRENCY, tiles.length); worker++) {
    fillTiles()
  }

  return () => controller.abort()

  function tilePosition(block: GroupedWallBlock, index: number) {
    return {
      x: block.x + (index % innerCols) * (tileW + gap),
      y: block.y + labelH + Math.floor(index / innerCols) * (tileH + gap),
    }
  }

  async function fillTiles() {
    while (!signal.aborted && cursor < tiles.length) {
      const { x, y, id } = tiles[cursor++]
      const bitmap = await loadThumbnail(id, variant, signal)
      if (!bitmap) continue
      try {
        if (signal.aborted) return
        drawCover(ctx, bitmap, x, y, tileW, tileH)
      } finally {
        bitmap.close()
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
