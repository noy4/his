import { describe, expect, it } from 'vitest'
import { resolveView, viewFromHash, viewHash } from './hash-route.ts'

describe('viewFromHash', () => {
  it('reads the first path segment', () => {
    expect(viewFromHash('#/youtube')).toBe('youtube')
    expect(viewFromHash('#/youtube/list')).toBe('youtube')
    expect(viewFromHash('#youtube')).toBe('youtube')
  })

  it('is empty for a bare or empty fragment', () => {
    for (const hash of ['', '#', '#/', '#//', '/youtube'])
      expect(viewFromHash(hash)).toBeNull()
  })

  it('decodes percent escapes and ignores malformed ones', () => {
    expect(viewFromHash('#/hello%20world')).toBe('hello world')
    expect(viewFromHash('#/%E0%A4%A')).toBeNull()
  })
})

describe('viewHash', () => {
  it('round-trips through viewFromHash', () => {
    for (const name of ['youtube', 'hello world'])
      expect(viewFromHash(viewHash(name))).toBe(name)
  })
})

describe('resolveView', () => {
  const views = ['dashboard', 'github']

  it('returns a known view, including nested paths', () => {
    expect(resolveView('#/github', views, 'dashboard')).toBe('github')
    expect(resolveView('#/github/list', views, 'dashboard')).toBe('github')
  })

  it('falls back for an unknown or missing hash', () => {
    expect(resolveView('#/nope', views, 'dashboard')).toBe('dashboard')
    expect(resolveView('', views, 'dashboard')).toBe('dashboard')
    expect(resolveView('#/%E0%A4%A', views, 'dashboard')).toBe('dashboard')
  })
})
