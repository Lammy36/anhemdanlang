import { Vec3 } from 'vec3';
import type { Item } from 'prismarine-item';
import { GameData } from './gameData';
import { LootStack } from './loot';
/** `[hi, lo]` / bigint / number NBT long as a bigint */
export declare function longToBigint(v: any): bigint;
export interface ContainerStore {
    gameData: GameData;
    keyOf(pos: {
        x: number;
        y: number;
        z: number;
    }): string;
    /** the block entity (field map) of a position, created when `create` (block name) is given */
    entityAt(world: any, pos: Vec3, create?: string): Promise<any | undefined>;
    removeEntity(world: any, pos: Vec3): Promise<any | undefined>;
    readSlots(entity: any, size: number): Array<Item | null>;
    writeSlots(entity: any, slots: Array<Item | null>): void;
    itemToNbt(item: Item, slot: number): any;
    itemFromNbt(nbtItem: any): Item | null;
    stackToItem(stack: LootStack): Item | undefined;
    /** replaces a `LootTable` of the block entity by the generated items; returns false when there is no table or it is unknown */
    unpackLoot(world: any, pos: Vec3, size: number): Promise<boolean>;
    /** puts a loot table (and optionally its seed) into a container, the items are generated when it is opened or broken */
    setLootTable(world: any, pos: Vec3, blockName: string, table: string, seed?: bigint): Promise<void>;
    /** the slots of a container block entity as a list of items (unpacks loot first) */
    itemsOf(world: any, pos: Vec3, size: number): Promise<Array<Item | null>>;
    /** items fall out of a container block at `pos` (set by the containers module) */
    dropStacks?: (world: any, pos: Vec3, items: Array<Item | null>) => void;
    /** writes a slot of a block entity at `pos` */
    putSlot(world: any, pos: Vec3, entity: any, slot: number, item: Item | null): void;
    setSlot(world: any, pos: Vec3, blockName: string, size: number, slot: number, item: Item | null): Promise<void>;
}
export declare function createContainerStore(serv: Server, options: Options): ContainerStore;
export type { LootStack };
