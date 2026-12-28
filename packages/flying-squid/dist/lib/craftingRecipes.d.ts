import type { IndexedData } from 'minecraft-data';
import type { Item } from 'prismarine-item';
interface Result {
    id: number;
    count: number;
    metadata?: number;
}
/** the result of a crafting grid, given row by row */
export declare function findCraftingResult(mcData: IndexedData, slots: Array<Item | null | undefined>, gridWidth: number): Result | undefined;
export declare const craftingRemainder: (mcData: IndexedData, item: Item) => number | undefined;
export {};
