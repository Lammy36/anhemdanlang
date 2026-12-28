import { Vec3 } from 'vec3';
type ColumnBlock = {
    name: string;
    boundingBox?: string;
    shapes?: number[][];
    getProperties?: () => Record<string, unknown>;
};
export type SpawnColumn = {
    getBlock: (pos: Vec3) => ColumnBlock;
};
/** getLevelRespawnPos for a dimension without a ceiling: the feet position above the column's top full block, null when the top is a fluid */
export declare function respawnPosInColumn(column: SpawnColumn, x: number, z: number, minY: number, maxY: number): Vec3 | null;
/** chunk offsets of vanilla's spawn search spiral: (0, 0) first, then outwards, within -5..5 */
export declare function spawnChunkSpiral(): Array<[number, number]>;
/** first valid surface spawn around the block position `origin` (x, z), null when no column in 11 x 11 chunks has a dry top */
export declare function findSurfaceSpawn(getColumn: (chunkX: number, chunkZ: number) => Promise<SpawnColumn>, origin: {
    x: number;
    z: number;
}, minY: number, maxY: number): Promise<Vec3 | null>;
export {};
