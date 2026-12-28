"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isNoisePreset = exports.NOISE_PRESETS = exports.PRESET_SETTINGS = void 0;
const builtin_1 = require("minecraft-worldgen/dist/recipe/builtin");
/** `preset` of the noise generator -> vanilla's noise settings */
exports.PRESET_SETTINGS = {
    default: 'minecraft:overworld', amplified: 'minecraft:amplified', large_biomes: 'minecraft:large_biomes', caves: 'minecraft:caves', floating_islands: 'minecraft:floating_islands'
};
/** what `preset` can be: vanilla's settings and the built-in recipes */
exports.NOISE_PRESETS = [...Object.keys(exports.PRESET_SETTINGS), ...Object.keys(builtin_1.BUILTIN_RECIPES)];
/** a world type of its own, saved in level.dat by this name */
const isNoisePreset = (name) => !!name && name !== 'default' && exports.NOISE_PRESETS.includes(name);
exports.isNoisePreset = isNoisePreset;
