import { expect, test } from 'vitest'
import { calculateGuiScale, resolveGuiScale } from './guiScale'

test.each([
  // width, height, expected (vanilla: largest integer scale with at least 320x240 GUI pixels)
  [854, 480, 2], // 854/2=427>=320, 480/2=240>=240; /3=284<320
  [1280, 720, 3], // 1280/3=426, 720/3=240
  [1920, 1080, 4], // capped at 4
  [2560, 1440, 4],
  [844, 390, 1], // phone landscape: height/2=195<240
  [390, 844, 1], // phone portrait: width/2=195<320
  [640, 480, 2], // 640/2=320, 480/2=240
  [639, 480, 1],
  [320, 240, 1],
])('calculateGuiScale(%i, %i) = %i', (width, height, expected) => {
  expect(calculateGuiScale(width, height)).toBe(expected)
})

test('maxScale caps the result', () => {
  expect(calculateGuiScale(3840, 2160, 3)).toBe(3)
  expect(calculateGuiScale(3840, 2160, 4)).toBe(4)
})

test('resolveGuiScale: 0 is Auto (vanilla default)', () => {
  expect(resolveGuiScale(0, 1920, 1080)).toBe(4)
  expect(resolveGuiScale(0, 1280, 720)).toBe(3)
  expect(resolveGuiScale(0, 844, 390)).toBe(1)
})

test('resolveGuiScale: a fixed choice is capped by Auto, never enlarged past it', () => {
  expect(resolveGuiScale(2, 1920, 1080)).toBe(2)
  expect(resolveGuiScale(4, 1280, 720)).toBe(3)
  expect(resolveGuiScale(3, 844, 390)).toBe(1)
  expect(resolveGuiScale(1, 1920, 1080)).toBe(1)
})
