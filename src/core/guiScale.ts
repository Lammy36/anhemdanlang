/** Vanilla GUI scale: the largest integer scale that keeps at least 320×240 GUI pixels on screen (1..maxScale). */
export const calculateGuiScale = (width: number, height: number, maxScale = 4): number => {
  let scale = 1
  while (scale < maxScale && width / (scale + 1) >= 320 && height / (scale + 1) >= 240) {
    scale++
  }
  return scale
}

/**
 * Vanilla GUI Scale option: 0 = Auto (the largest scale that keeps 320×240 GUI pixels, same as `calculateGuiScale`),
 * 1..maxScale = the player's fixed choice, never larger than Auto (vanilla caps a fixed scale the same way).
 */
export const resolveGuiScale = (preference: number, width: number, height: number, maxScale = 4): number => {
  const auto = calculateGuiScale(width, height, maxScale)
  if (!preference || !Number.isFinite(preference) || preference < 1) return auto
  return Math.min(Math.floor(preference), auto)
}
