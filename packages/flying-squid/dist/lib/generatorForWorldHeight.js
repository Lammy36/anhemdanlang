"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generatorForWorldHeight = void 0;
/**
 * The noise generator (minecraft-worldgen) only builds the 1.18+ overworld (384 blocks from y=-64) and throws for any other height range.
 * Worlds of older versions have no generator then: their saved chunks load as they are and new chunks are empty.
 */
const generatorForWorldHeight = (name, minY, worldHeight) => {
    return name === 'noise' && (minY !== -64 || worldHeight !== 384) ? 'empty' : name;
};
exports.generatorForWorldHeight = generatorForWorldHeight;
