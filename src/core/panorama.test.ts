import { expect, test } from 'vitest'
import { isChristmasPanorama } from './panorama'

test('christmas panorama is shown on Dec 24-26 only', () => {
  expect(isChristmasPanorama(new Date(2026, 11, 23))).toBe(false)
  expect(isChristmasPanorama(new Date(2026, 11, 24))).toBe(true)
  expect(isChristmasPanorama(new Date(2026, 11, 25))).toBe(true)
  expect(isChristmasPanorama(new Date(2026, 11, 26))).toBe(true)
  expect(isChristmasPanorama(new Date(2026, 11, 27))).toBe(false)
  expect(isChristmasPanorama(new Date(2026, 0, 25))).toBe(false)
})
