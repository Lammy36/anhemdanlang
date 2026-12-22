import { expect, test } from 'vitest'
import { computeAttackStrength, DEFAULT_ATTACK_SPEED, getAttackStrengthDelayTicks } from './attackStrength'

test('attack strength delay follows vanilla 20 / attack speed', () => {
  expect(getAttackStrengthDelayTicks(DEFAULT_ATTACK_SPEED)).toBe(5)
  expect(getAttackStrengthDelayTicks(1.6)).toBeCloseTo(12.5)
  // bad/missing attribute values fall back to the player default
  expect(getAttackStrengthDelayTicks(0)).toBe(5)
  expect(getAttackStrengthDelayTicks(Number.NaN)).toBe(5)
})

test('attack strength scale fills from 0 to 1 over the cooldown and clamps', () => {
  // hand (4 attacks/s, 5 ticks)
  expect(computeAttackStrength(0, 4)).toBe(0)
  expect(computeAttackStrength(2, 4)).toBeCloseTo(0.4)
  expect(computeAttackStrength(5, 4)).toBe(1)
  expect(computeAttackStrength(50, 4)).toBe(1)
  // sword (1.6 attacks/s, 12.5 ticks)
  expect(computeAttackStrength(0, 1.6)).toBe(0)
  expect(computeAttackStrength(13, 1.6)).toBe(1)
  expect(computeAttackStrength(6, 1.6)).toBeCloseTo(0.48)
  // never negative
  expect(computeAttackStrength(-3, 4)).toBe(0)
})
