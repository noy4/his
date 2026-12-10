import { describe, expect, it } from 'vitest'
import dayjs from 'dayjs'
import { wallFormat } from '../thumb-wall-image.ts'
import { wallFileName } from '../wall-export.ts'
import type { GalleryPeriod } from '../wall-groups.ts'

const month: GalleryPeriod = { mode: 'month', month: '2026-11', year: '2026' }
const year: GalleryPeriod = { mode: 'year', month: '2026-11', year: '2026' }
const all: GalleryPeriod = { mode: 'all', month: '2026-11', year: '2026' }

describe('wallFileName', () => {
  it('names a month by its key', () => {
    expect(wallFileName({ period: month, grouped: false, ext: 'jpg' })).toBe('his-youtube-2026-11.jpg')
  })

  it('names a year by its year', () => {
    expect(wallFileName({ period: year, grouped: false, ext: 'jpg' })).toBe('his-youtube-2026.jpg')
  })

  it('marks all time with the export month', () => {
    expect(wallFileName({ period: all, grouped: false, ext: 'jpg' }))
      .toBe(`his-youtube-all-${dayjs().format('YYYY-MM')}.jpg`)
  })

  it('adds the grouped suffix before the extension', () => {
    expect(wallFileName({ period: year, grouped: true, ext: 'jpg' })).toBe('his-youtube-2026-grouped.jpg')
    expect(wallFileName({ period: month, grouped: true, ext: 'png' })).toBe('his-youtube-2026-11-grouped.png')
  })
})

describe('wallFormat', () => {
  it('keeps small sheets lossless', () => {
    expect(wallFormat({ width: 1000, height: 1000 })).toEqual({ mime: 'image/png', ext: 'png' })
    expect(wallFormat({ width: 2000, height: 1000 })).toEqual({ mime: 'image/png', ext: 'png' })
  })

  it('compresses sheets above two million pixels', () => {
    expect(wallFormat({ width: 2000, height: 1001 })).toEqual({ mime: 'image/jpeg', ext: 'jpg' })
    expect(wallFormat({ width: 4912, height: 2624 })).toEqual({ mime: 'image/jpeg', ext: 'jpg' })
  })
})
