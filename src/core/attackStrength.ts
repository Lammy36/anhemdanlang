/** Vanilla default attack speed (attacks per second) for entities without the attribute (players, hand). */
export const DEFAULT_ATTACK_SPEED = 4

/**
 * Vanilla `Player.getCurrentItemAttackStrengthDelay`: 1 / attackSpeed * 20 ticks.
 * A sword (1.6 attacks/s) takes 12.5 ticks, a hand (4) 5 ticks.
 */
export const getAttackStrengthDelayTicks = (attackSpeedPerSecond: number): number => {
  const speed = Number.isFinite(attackSpeedPerSecond) && attackSpeedPerSecond > 0 ? attackSpeedPerSecond : DEFAULT_ATTACK_SPEED
  return 20 / speed
}

/**
 * Vanilla `LivingEntity.getAttackStrengthScale(0)`: ticks since the last attack divided by the cooldown ticks,
 * clamped to 0..1. 1 = fully charged (the crosshair indicator shows the full sprite).
 */
export const computeAttackStrength = (ticksSinceAttack: number, attackSpeedPerSecond: number): number => {
  const delay = getAttackStrengthDelayTicks(attackSpeedPerSecond)
  return Math.min(1, Math.max(0, ticksSinceAttack / delay))
}
