import { LevelDatWrite } from 'prismarine-provider-anvil/src/level';
/** NBT long as prismarine-nbt gives it: [high, low] signed int32s (low is read as signed, so it must be unsigned before combining) */
export declare function longArrayToNumberBigint(longArray: number[]): bigint;
export declare function longArrayToNumber(longArray: number[]): number;
/** [high, low] signed int32s for an NBT long. An unsigned low (>= 2^31) can't be written and failed saving level.dat for about half of random seeds */
export declare const numberToLongArray: (num: bigint | number) => [number, number];
export declare function writeLevelDat(path: string, value: LevelDatWrite & {
    time?: number;
} & {
    GameRules: any;
}, oldLevelRaw?: any): Promise<void>;
