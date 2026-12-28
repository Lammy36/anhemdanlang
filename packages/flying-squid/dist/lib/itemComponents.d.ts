import type { Item } from 'prismarine-item';
type Component = {
    type: string;
    data: any;
};
type Stack = Item & {
    components?: Component[];
    removedComponents?: unknown[];
    componentMap?: Map<string, Component>;
};
export declare function sameComponents(a: Stack, b: Stack): boolean;
/** Used up durability. Since 1.20.5 it is the `damage` component, which prismarine-item reads but does not write. */
export declare function setItemDamage(item: Stack, used: number): void;
/**
 * JSON as a list of strings for NBT, where one string ends at 64 KB. Half of a letter outside of the basic plane cannot be written, they are escaped.
 */
export declare function toPieces(value: unknown): RegExpMatchArray;
export declare const fromPieces: (pieces: string[]) => any;
/** What a plugin has put into an item under this name. */
export declare function getItemData(item: Stack | null | undefined, name: string): any;
/** Puts anything JSON can hold into an item, `undefined` takes it out. It stays with the item everywhere, and only items with the same data go on one stack. */
export declare function setItemData(item: Stack, name: string, data: unknown): void;
export declare function saveComponents(item: Stack, out: any): void;
export declare function loadComponents(item: Stack, raw: any): Stack;
export {};
