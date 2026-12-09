import dayjs from 'dayjs'
import type { WallFormat } from './thumb-wall-image'
import type { GalleryPeriod } from './wall-groups'

const JPEG_QUALITY = 0.92

type WallFileNameOptions = {
  period: GalleryPeriod
  grouped: boolean
  ext: string
}

/** `his-youtube-2026-11.jpg`, `his-youtube-2026-grouped.jpg`, `his-youtube-all-2026-12.jpg`. */
export function wallFileName({ period, grouped, ext }: WallFileNameOptions): string {
  return `his-youtube-${periodScope(period)}${grouped ? '-grouped' : ''}.${ext}`
}

/** `YYYY-MM` for a month, `YYYY` for a year, `all-YYYY-MM` for all time. */
function periodScope(period: GalleryPeriod): string {
  switch (period.mode) {
    case 'month':
      return period.month
    case 'year':
      return period.year
    case 'all':
      return `all-${dayjs().format('YYYY-MM')}`
  }
}

export function downloadCanvas(canvas: HTMLCanvasElement, name: string, { mime }: WallFormat): void {
  canvas.toBlob((blob) => {
    if (!blob) return

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, mime, JPEG_QUALITY)
}
