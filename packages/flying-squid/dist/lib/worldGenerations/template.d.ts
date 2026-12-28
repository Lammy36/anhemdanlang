import { Vec3 } from 'vec3';
/**
 * Default single-character → Minecraft block-name mapping used by the
 * chunk-template generator.  Users can override any entry (or add new ones)
 * via `generation.options.blockMap`.
 */
export declare const DEFAULT_BLOCK_MAP: Record<string, string>;
/**
 * Parses a block-map override string into a `Record<string, string>`.
 *
 * Format: comma-separated `CHAR=block_name` pairs (whitespace around
 * `=` and `,` is ignored).
 *
 * @example
 * parseBlockMap("C=cobblestone, G=glass_pane, X=diamond_block")
 * // → { C: 'cobblestone', G: 'glass_pane', X: 'diamond_block' }
 */
export declare function parseBlockMap(s: string): Record<string, string>;
/**
 * Expands a run-length-encoded row string.
 * "3B" → "BBB", "7A" → "AAAAAAA", bare "C" → "C".
 */
export declare function decodeRLE(s: string): string;
export interface LayerData {
    /**
     * 0-based floor index as written in the template (Y0, Y1, …).
     * Absolute world Y = baseY + yIndex.
     */
    yIndex: number;
    /** Fully decoded (RLE-expanded) row strings, one per Z offset */
    rows: string[];
}
/**
 * Parses a chunk-template string into an array of LayerData objects.
 *
 * Strict format:
 *   Y<n>: row0 | row1 | … | rowN-1  Y<n>: …
 *
 * - Layers are delimited by the next `Y<digits>:` token (no other separator).
 * - `<n>` is a 0-based floor index; the chunk generator maps it to world Y
 *   via `baseY + n` (default baseY = 64).
 * - Rows are separated by `|`.  Leading/trailing whitespace around each row
 *   is stripped before RLE decoding.
 * - Run-length encoding: `3C` → `CCC`, `7A` → `AAAAAAA`, bare `C` → `C`.
 * - `A` (or a space) represents air and is never written to the chunk.
 * - Width and depth are inferred from the decoded rows (no explicit header).
 *
 * @example
 * "Y0: 16C | 16C  Y1: C14AC | C14AC"
 */
export declare function parseTemplate(templateStr: string): LayerData[];
/**
 * Returns the deterministic spawn point for a chunk-template world.
 * The player is placed one block above the Y0 floor (`baseY + 1`) at a
 * fixed 10-block inset from the template's (0, 0) corner.
 */
export declare function getTemplateSpawnPoint(options: any): Vec3;
/**
 * Returns a `(chunkX, chunkZ) => Chunk` generator that paints the decoded
 * template structure into the world starting at (0, baseY, 0).
 *
 * A stone block is guaranteed directly below the spawn position so the
 * player always has something solid to land on regardless of what the
 * template has at that cell.
 *
 * Chunks that do not overlap the structure are returned as empty (air +
 * full sky-light), compatible with every generator contract.
 *
 * @param templateStr  Encoded template string (see parseTemplate).
 * @param options      generationOptions forwarded from world.ts
 *                     (must include `version`; may include `minY`,
 *                     `worldHeight`, `baseY`).
 * @param userBlockMap Optional extra / override char→name mappings on top
 *                     of DEFAULT_BLOCK_MAP.  Accepts a string
 *                     (`"C=cobblestone, G=glass"`) or a plain object.
 */
export declare function makeTemplateGenerator(templateStr: string, options: any, userBlockMap?: Record<string, string> | string): (chunkX: number, chunkZ: number) => any;
