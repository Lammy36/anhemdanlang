/**
 * prismarine-chunk (1.18+ chunks) `setBiome` computes the biome cell with `toBiomePos(pos)` without the chunk's minY, so every biome lands in the first
 * 4-block row of its section and the rest stays biome id 0 (the_void): wrong grass / foliage / water tints in the client. Replaces `setBiome` of the
 * instance by a version that uses the same cell as `getBiome`.
 */
export declare function fixSetBiome<T extends {
    biomes?: any[];
    minY?: number;
    setBiome?: (pos: any, id: number) => void;
}>(chunk: T): T;
