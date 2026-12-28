import type { Item } from 'prismarine-item';
import { Vec3 } from 'vec3';
import type { CustomWorld } from './world';
/**
 * Data of single blocks: a machine, a tank, a sign with a picture. Whoever registers it says what the data is, this module creates it with the block, saves and loads it
 * with the chunk and forgets it with the chunk or the block. See docs/blocks.md
 *
 * It is saved as a block entity (`column.blockEntities`) with the data as JSON. The JSON is only made when somebody reads it, so a machine can change its data on every tick.
 */
type Position = {
    x: number;
    y: number;
    z: number;
};
export interface BlockPlace {
    world: CustomWorld;
    position: Vec3;
    /** name of the block */
    block: string;
}
/** Why a block is set. All of it is optional. */
export interface BlockCause {
    player?: Player;
    /** the item it is placed from */
    item?: Item;
    /** gets the contents of the block that goes. Without it they fall on the ground */
    collect?: Item[];
}
export interface BlockDataType<T> {
    /** name of the block entity in the save, like `mymod:machine` */
    id: string;
    /** names of the blocks that have it */
    blocks: readonly string[];
    /** data of a new block. `item` is the item it was placed from, see `toItem` */
    create: (place: BlockPlace, cause: BlockCause) => T;
    /** what is saved, anything JSON can hold. Without it: the data itself */
    save?: (data: T) => any;
    /** the data from what `save` gave. Without it: what was saved is the data */
    load?: (saved: any, place: BlockPlace) => T;
    /** reads a block entity with this id that was not written by this module (NBT). Nothing: the block gets new data */
    upgrade?: (nbt: Record<string, any>, place: BlockPlace) => T | undefined;
    /** puts the data into the item of a block that is broken, `create` can take it out again: `serv.itemData` is made for it */
    toItem?: (data: T, item: Item) => void;
    /** items that fall out when the block goes, however it goes. Not what `toItem` has put into the item */
    contents?: (data: T) => Array<Item | null | undefined>;
    added?: (data: T, place: BlockPlace, how: 'placed' | 'loaded' | 'moved') => void;
    removed?: (data: T, place: BlockPlace, how: 'broken' | 'unloaded' | 'moved') => void;
}
export interface BlockDataAccess<T> {
    /** the data of the block at a position, nothing in a chunk that is not loaded or when it is another block */
    at: (world: CustomWorld, position: Position) => T | undefined;
    /** has to be called after a change, or it is not saved */
    changed: (world: CustomWorld, position: Position) => void;
    /** all of them in loaded chunks */
    all: () => IterableIterator<BlockPlace & {
        data: T;
    }>;
}
export declare const server: (serv: Server) => void;
declare global {
    interface Server {
        /**
         * Data of plugins in items, by name: anything JSON can hold. It stays with the item in windows, in creative, on the ground and in the save, and only items with the same data share a stack.
         * The client gets it too. `set` changes the item, `undefined` takes the data out.
         */
        itemData: {
            get: (item: Item | null | undefined, name: string) => any;
            set: (item: Item, name: string, data: unknown) => void;
        };
        /** Data of single blocks that is saved with the world, see docs/blocks.md */
        blockData: {
            /** Gives blocks their own data. Once for each kind of data, any time: blocks in loaded chunks get theirs at once. */
            register: <T>(type: BlockDataType<T>) => BlockDataAccess<T>;
            /** puts the data of the block at `position` into its own item (`toItem`), other items stay as they are */
            itemWithData: (world: CustomWorld, position: Position, item: Item) => Item;
        };
    }
}
export {};
