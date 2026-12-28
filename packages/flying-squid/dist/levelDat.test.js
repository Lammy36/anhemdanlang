"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const prismarine_nbt_1 = __importDefault(require("prismarine-nbt"));
const levelDat_1 = require("./levelDat");
const seeds = [0n, 1n, -1n, 12345n, 2147483648n, 4294967295n, -2147483649n, 9223372036854775807n, -9223372036854775808n, 7035853184574934210n, -4172144997902289642n];
(0, vitest_1.test)('numberToLongArray gives signed int32 halves that round-trip', () => {
    for (const seed of seeds) {
        const [high, low] = (0, levelDat_1.numberToLongArray)(seed);
        (0, vitest_1.expect)(high).toBe(high | 0);
        (0, vitest_1.expect)(low).toBe(low | 0);
        (0, vitest_1.expect)((0, levelDat_1.longArrayToNumberBigint)([high, low])).toBe(seed);
    }
});
(0, vitest_1.test)('a seed with the low half >= 2^31 can be written as an NBT long and read back', () => {
    for (const seed of seeds) {
        const written = prismarine_nbt_1.default.writeUncompressed({ type: 'compound', name: '', value: { RandomSeed: { type: 'long', value: (0, levelDat_1.numberToLongArray)(seed) } } });
        const parsed = prismarine_nbt_1.default.parseUncompressed(written);
        (0, vitest_1.expect)((0, levelDat_1.longArrayToNumberBigint)(parsed.value.RandomSeed.value)).toBe(seed);
    }
});
(0, vitest_1.test)('longArrayToNumber reads times above 2^31 and the high half', () => {
    (0, vitest_1.expect)((0, levelDat_1.longArrayToNumber)((0, levelDat_1.numberToLongArray)(3_000_000_000))).toBe(3_000_000_000);
    (0, vitest_1.expect)((0, levelDat_1.longArrayToNumber)([1, 5])).toBe(2 ** 32 + 5);
    (0, vitest_1.expect)((0, levelDat_1.longArrayToNumber)((0, levelDat_1.numberToLongArray)(-5))).toBe(-5);
});
