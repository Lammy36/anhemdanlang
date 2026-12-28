import type { IndexedData } from 'minecraft-data';
import type { Item } from 'prismarine-item';
import type { Window } from 'prismarine-windows';
/**
 * What a click in a window does, like in vanilla. The server runs this and is always right; clients only predict it.
 * Items in slots are never changed in place: every change is a new item given to `window.updateSlot`, so listeners (chests, furnaces, other viewers) see all of them.
 */
export interface WindowRules {
    /**
     * crafting grid, row by row; the result is in slot 0.
     * `refill`: takes one more of a used ingredient from somewhere else, true when there was one: the grid stays as it is. A shift click then makes one stack at most.
     */
    crafting?: {
        start: number;
        width: number;
        refill?: (item: Item) => boolean;
    };
    /** false: the item cannot be put into the slot (taking is always possible) */
    canPlace?: (slot: number, item: Item) => boolean;
    /** slots of the container a shift click on an item of the player tries, in this order (default: all of them) */
    quickMoveTo?: (item: Item) => number[];
}
export interface ClickContext {
    window: Window;
    rules: WindowRules;
    registry: IndexedData;
    Item: {
        new (type: number, count: number, metadata?: number): Item;
    };
    /** slot 45 and the armor slots exist only in the player's own inventory */
    isPlayerInventory: boolean;
    creative: boolean;
    /** throws an item into the world */
    drop: (item: Item) => void;
}
/** the two items can share a stack */
export declare function sameItem(a: Item, b: Item): boolean;
/** a copy with another count, null when nothing is left */
export declare function withCount(item: Item, count: number): Item | null;
/** Puts an item into the slots, on top of the same items first, then into empty slots. Returns what did not fit. */
export declare function insertItem(window: Window, item: Item, slots: number[], ctx?: ClickContext): Item | null;
/** how many of the item fit into the slots */
export declare function roomFor(window: Window, item: Item, slots: number[]): number;
export declare const hotbarFirst: (window: Window) => number[];
export declare function updateCraftingResult({ window, rules, registry, Item }: ClickContext): void;
/** the items of the crafting grid and the cursor go back to the player: the window closes */
export declare function returnItems(ctx: ClickContext): void;
export declare function clickWindow(ctx: ClickContext, { slot, mouseButton, mode }: {
    slot: number;
    mouseButton: number;
    mode: number;
}): void;
