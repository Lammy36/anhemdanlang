export type PingLevel = 1 | 2 | 3 | 4 | 5 | 'unknown'

/** Vanilla signal bars: 5 at <150 ms, 4 at <300, 3 at <600, 2 at <1000, 1 above; unknown when not measured/sent */
export const getPingLevel = (ping: number | undefined): PingLevel => {
  if (ping === undefined || ping < 0) return 'unknown'
  if (ping < 150) return 5
  if (ping < 300) return 4
  if (ping < 600) return 3
  if (ping < 1000) return 2
  return 1
}
