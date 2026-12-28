export type SeedPreview =
  | { kind: 'empty' }
  | { kind: 'numeric', value: string }
  | { kind: 'hashed', value: string, why: string }

const JAVA_LONG_MIN = -0x80_00_00_00_00_00_00_00n
const JAVA_LONG_MAX = 0x7f_ff_ff_ff_ff_ff_ff_ffn

/** Java `String.hashCode()` (UTF-16), matching Java Edition create-world word seeds. */
export const javaStringHash = (value: string) => {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    // eslint-disable-next-line unicorn/prefer-math-trunc, unicorn/prefer-code-point -- signed 32-bit UTF-16 Java String.hashCode semantics
    hash = (Math.imul(31, hash) + value.charCodeAt(i)) | 0
  }
  return hash
}

/** Mirrors Java Edition 1.18–26.3 world seed parsing. */
export function previewJavaSeed (raw: string): SeedPreview {
  if (raw.length === 0) return { kind: 'empty' }
  if (/^-?\d+$/.test(raw)) {
    try {
      const value = BigInt(raw)
      if (value >= JAVA_LONG_MIN && value <= JAVA_LONG_MAX) {
        return { kind: 'numeric', value: value.toString() }
      }
    } catch { /* Overflow values are hashed like Java word seeds. */ }
    return {
      kind: 'hashed',
      value: String(javaStringHash(raw)),
      why: 'outside a Java long (±2⁶³−1), so Java hashes it like a word'
    }
  }

  let why = 'word seed → Java String.hashCode()'
  if (raw !== raw.trim()) why = 'Java does not trim: leading/trailing spaces make this a word seed'
  else if (raw.includes(',') || /\s/.test(raw)) why = 'commas/spaces are not digits, so this is hashed (not the number)'
  else if (raw.startsWith('+')) why = 'a leading + is not a Java long, so this is hashed'
  else if (/^-?\d+[eE.]/.test(raw)) why = 'decimals / scientific notation are hashed, not parsed as a number'

  return { kind: 'hashed', value: String(javaStringHash(raw)), why }
}

/** Uses today's date and "-2", "-3", ... for names that already exist. */
export const defaultWorldName = (existing: string[]) => {
  const now = new Date()
  const base = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const taken = new Set(existing.map(name => name.toLowerCase()))
  if (!taken.has(base)) return base
  let suffix = 2
  while (taken.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}
