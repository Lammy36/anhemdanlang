import type { Item } from 'prismarine-item';
/**
 * Tool wear: mining, hitting, shooting and lighting fires use up the durability of the item in the hand (survival and adventure only), Unbreaking makes it last longer.
 * An item that is used up is removed and the clients get the "item broke" status (`entity_status` 47): the client plays the break sound and shows the particles.
 * No mending and no wear of armour (yet).
 */
export type ToolUse = 'mine' | 'attack' | 'use';
/** durability points one use costs, 0 for things that are no tools */
export declare const wearOf: (itemName: string, use: ToolUse) => number;
/** What a use costs for a tool of a plugin: durability points, or a function that returns the item afterwards (null = it is used up) for tools that need something else, such as fuel. */
export type ToolWear = Partial<Record<ToolUse, number>> | ((use: ToolUse, item: Item, player: Player) => Item | null);
/** the item after losing `points`, null when it broke; `random` decides about Unbreaking */
export declare function wearItem(item: Item, points: number, random?: () => number): Item | null;
export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Server {
        /** tools of plugins by item name; the vanilla ones are known */
        toolWear: Map<string, ToolWear>;
    }
    interface Player {
        /** wears the tool in the main hand (survival / adventure); true when it broke and was removed */
        wearHeldItem: (use: ToolUse) => boolean;
    }
}
