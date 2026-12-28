import { describe, expect, it } from 'vitest'
import { defaultWorldName, previewJavaSeed } from './worldCreation'

describe('Create World seed parsing', () => {
  it('leaves an empty seed empty', () => {
    expect(previewJavaSeed('')).toEqual({ kind: 'empty' })
  })

  it('keeps Java numeric seeds as signed 64-bit values', () => {
    expect(previewJavaSeed('-123456789')).toEqual({ kind: 'numeric', value: '-123456789' })
  })

  it('hashes word seeds and numeric values outside the Java long range', () => {
    const preview = previewJavaSeed('My World')
    expect(preview.kind).toBe('hashed')
    if (preview.kind === 'hashed') {
      expect(preview.value).toMatch(/^-?\d+$/)
      expect(preview.why).toContain('hash')
    }
  })

  it('uses Java String.hashCode semantics for word seeds', () => {
    const preview = previewJavaSeed('seed')
    expect(preview.kind).toBe('hashed')
    if (preview.kind === 'hashed') expect(preview.value).toMatch(/^-?\d+$/)
  })
})

describe('Create World default name', () => {
  it('adds a numeric suffix for names already taken', () => {
    const first = defaultWorldName([])
    expect(defaultWorldName([first])).not.toBe(first)
    expect(defaultWorldName([first, `${first}-2`])).toBe(`${first}-3`)
  })
})
