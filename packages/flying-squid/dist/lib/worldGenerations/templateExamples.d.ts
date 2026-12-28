/**
 * Built-in `chunkTemplate` examples.  Reference one from config with:
 *
 *   "chunkTemplate": "[castle]"        // case-insensitive
 *   "chunkTemplate": "[pirate_ship]"
 *   "chunkTemplate": "[skyscraper]"
 *
 * Each template uses the strict `Y<n>: row | row | …` format documented on
 * `parseTemplate`.  All builds start at world Y `baseY` (default 64) and
 * extend upward.  Default `blockMap` is assumed (C=cobblestone, M=mossy,
 * G=glass, R=red_wool, D=dark_oak_planks, I=iron_block, S=stone, B=bricks,
 * W=oak_planks, Y=gold_block, T=stone_bricks, Q=quartz_block, H=sandstone,
 * U=sea_lantern, F=oak_log, …).
 */
export declare const TEMPLATE_EXAMPLES: Record<string, string>;
/**
 * If `templateStr` is exactly `[name]` (whitespace tolerated), return the
 * matching built-in example; otherwise return `templateStr` unchanged.
 *
 * Throws when the example name is not registered.
 */
export declare function resolveTemplate(templateStr: string): string;
