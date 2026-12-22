import { expect, test } from 'vitest'
import { getPingLevel } from './pingLevel'

test('vanilla ping bars: 150/300/600/1000 ms steps', () => {
  expect(getPingLevel(0)).toBe(5)
  expect(getPingLevel(149)).toBe(5)
  expect(getPingLevel(150)).toBe(4)
  expect(getPingLevel(299)).toBe(4)
  expect(getPingLevel(300)).toBe(3)
  expect(getPingLevel(599)).toBe(3)
  expect(getPingLevel(600)).toBe(2)
  expect(getPingLevel(999)).toBe(2)
  expect(getPingLevel(1000)).toBe(1)
  expect(getPingLevel(5000)).toBe(1)
})

test('unknown ping shows the unknown icon', () => {
  expect(getPingLevel(undefined)).toBe('unknown')
  expect(getPingLevel(-1)).toBe('unknown')
})
