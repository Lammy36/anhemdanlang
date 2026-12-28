"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.numberToLongArray = void 0;
exports.longArrayToNumberBigint = longArrayToNumberBigint;
exports.longArrayToNumber = longArrayToNumber;
exports.writeLevelDat = writeLevelDat;
const fs_1 = __importDefault(require("fs"));
const prismarine_nbt_1 = __importDefault(require("prismarine-nbt"));
const util_1 = require("util");
const zlib_1 = __importDefault(require("zlib"));
async function write(nbtData) {
    const data = await prismarine_nbt_1.default.writeUncompressed(nbtData);
    return await (0, util_1.promisify)(zlib_1.default.gzip)(data);
}
/** NBT long as prismarine-nbt gives it: [high, low] signed int32s (low is read as signed, so it must be unsigned before combining) */
function longArrayToNumberBigint(longArray) {
    const [high, low] = longArray;
    return BigInt.asIntN(64, (BigInt(high | 0) << 32n) | BigInt(low >>> 0));
}
function longArrayToNumber(longArray) {
    return Number(longArrayToNumberBigint(longArray));
}
/** [high, low] signed int32s for an NBT long. An unsigned low (>= 2^31) can't be written and failed saving level.dat for about half of random seeds */
const numberToLongArray = (num) => {
    if (typeof num === 'number')
        num = BigInt(Math.trunc(num));
    return [Number(BigInt.asIntN(32, num >> 32n)), Number(BigInt.asIntN(32, num))];
};
exports.numberToLongArray = numberToLongArray;
async function writeLevelDat(path, value, oldLevelRaw) {
    const nbt = {
        type: 'compound',
        name: '',
        value: {
            Data: {
                type: 'compound',
                value: {
                    ...oldLevelRaw?.value?.Data?.value,
                    GameRules: {
                        type: 'compound',
                        value: {
                            ...oldLevelRaw?.value?.Data?.value.GameRules?.value,
                            ...Object.fromEntries(Object.entries(value.GameRules ?? {}).map(([key, val]) => {
                                return [key, {
                                        type: 'string',
                                        value: val ? 'true' : 'false'
                                    }];
                            })),
                        }
                    },
                    Version: {
                        type: 'compound',
                        value: {
                            Name: {
                                type: 'string',
                                value: value.Version?.Name
                            }
                        }
                    },
                    LevelName: {
                        type: 'string',
                        value: value.LevelName ?? 'prismarine-world'
                    },
                    generatorName: {
                        type: 'string',
                        value: value.generatorName
                    },
                    version: {
                        type: 'int',
                        value: 19133
                    },
                    RandomSeed: {
                        type: 'long',
                        value: value.RandomSeed
                    },
                    allowCommands: {
                        type: 'byte',
                        value: (value.allowCommands ?? true) ? 1 : 0
                    },
                    GameType: {
                        type: 'int',
                        value: value.GameType ?? 0
                    },
                    Difficulty: {
                        type: 'byte',
                        value: value.Difficulty ?? 2
                    },
                    hardcore: {
                        type: 'byte',
                        value: value.hardcore ? 1 : 0
                    },
                    ...(value.SpawnX !== undefined ? { SpawnX: { type: 'int', value: value.SpawnX } } : {}),
                    ...(value.SpawnY !== undefined ? { SpawnY: { type: 'int', value: value.SpawnY } } : {}),
                    ...(value.SpawnZ !== undefined ? { SpawnZ: { type: 'int', value: value.SpawnZ } } : {}),
                    DayTime: {
                        type: 'long',
                        value: (0, exports.numberToLongArray)(value.time ?? 0)
                    }
                }
            }
        }
    };
    const data = await write(nbt);
    await fs_1.default.promises.writeFile(path, data);
}
