import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { before, describe, it } from 'node:test'
import { createDb, migrate } from '../../../db/db.ts'
import { sourceProfile, seedUrl } from '../../../testing/db.ts'
import { yearRange } from '../../../db/query/filters.ts'
import { youtubeSearch, youtubeStats } from '../youtube.ts'

const at = (iso: string) => new Date(iso).getTime()

const handle = new DatabaseSync(':memory:')
const db = createDb(handle)

before(async () => {
  await migrate(handle)
  await db.insertInto('source_profiles').values(sourceProfile).execute()
  // last minute of 2025
  await seedUrl(db, { id: 1, url: 'https://www.youtube.com/watch?v=old', title: 'Old', times: [at('2025-12-31T23:59')] })
  // first minute of 2026
  await seedUrl(db, { id: 2, url: 'https://www.youtube.com/watch?v=new', title: 'New', times: [at('2026-01-01T00:00')] })
  await seedUrl(db, { id: 3, url: 'https://www.youtube.com/watch?v=mid', title: 'Mid', times: [at('2026-06-15T12:00')] })
})

describe('yearRange', () => {
  it('covers the local year only', () => {
    assert.deepEqual(yearRange('2026'), [
      at('2026-01-01T00:00'),
      at('2027-01-01T00:00'),
    ])
  })

  it('rejects a non-year value', () => {
    assert.throws(() => yearRange('2026-01'), /YYYY/)
  })
})

describe('youtube period scoping', () => {
  it('counts only visits inside the given year', async () => {
    const { totals } = await youtubeStats(db, { year: '2026' })
    assert.equal(totals.visits, 2)
    assert.equal(totals.firstVisit, at('2026-01-01T00:00'))
  })

  it('returns only items inside the given year', async () => {
    const page = await youtubeSearch(db, { year: '2026' })
    assert.deepEqual(page.items.map((item) => item.id).sort(), [2, 3])
  })

  it('prefers month when both month and year are given', async () => {
    const { totals } = await youtubeStats(db, { month: '2026-01', year: '2025' })
    assert.equal(totals.visits, 1)
  })
})
