import { parseYoutubeUrl, type HistoryItem } from '@his/core'
import type { WallLayout } from './thumb-wall-image'

const MAX_CONCURRENCY = 8

export function fillGalleryCanvas(canvas: HTMLCanvasElement, items: HistoryItem[], layout: WallLayout) {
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
        const scale = Math.max(tileW / bitmap.width, tileH / bitmap.height)
        const sourceW = tileW / scale
        const sourceH = tileH / scale
        ctx.drawImage(bitmap, (bitmap.width - sourceW) / 2, (bitmap.height - sourceH) / 2,
          sourceW, sourceH, x, y, tileW, tileH)
      } finally {
        bitmap.close()
      }
    }
  }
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
