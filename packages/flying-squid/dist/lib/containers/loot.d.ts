/**
 * Loot table evaluation for containers (chests, barrels, ...): the part of vanilla's `LootTable.fill` that matters for a chest:
 * pools -> weighted entries -> item functions (set_count, set_damage, enchant_*, set_potion, ...) -> stacks split / shuffled into the free slots.
 *
 * Both datapack formats are read: 1.20.x (`functions`, `conditions`, `function`) and 1.21.x+ (`modifier`, `condition`, `type`).
 * The random source is java.util.Random (as `LegacyRandomSource` in vanilla), seeded with the `LootTableSeed` of the container, so the same seed gives the same loot.
 */
/** java.util.Random (48-bit LCG) */
export declare class JavaRandom {
    private seed;
    private static readonly MASK;
    constructor(seed?: bigint | number);
    private next;
    nextInt(bound?: number): number;
    nextBoolean(): boolean;
    nextFloat(): number;
    nextLong(): bigint;
    /** `Mth.nextInt(random, min, max)` */
    intBetween(min: number, maxInclusive: number): number;
}
/** an item stack before it is turned into a prismarine item */
export interface LootStack {
    /** item name without namespace */
    name: string;
    count: number;
    damage?: number;
    /** [enchantment name, level] */
    enchantments?: Array<[string, number]>;
    potion?: string;
    customName?: string;
}
export interface LootEnchantment {
    name: string;
    maxLevel: number;
    weight: number;
    minCost: {
        a: number;
        b: number;
    };
    maxCost: {
        a: number;
        b: number;
    };
    category?: string;
    exclude?: string[];
}
export interface LootEnv {
    /** parsed loot table json by id (`minecraft:chests/simple_dungeon`) */
    getTable: (id: string) => any | undefined;
    /** max stack size / durability of an item, undefined when the item does not exist in the running version (the stack is dropped) */
    itemInfo: (name: string) => {
        stackSize: number;
        maxDurability?: number;
    } | undefined;
    enchantments?: LootEnchantment[];
    /** names of the items of an item tag (`#minecraft:foo`) */
    getItemTag?: (id: string) => string[];
}
/** the item categories an enchantment applies to (names of `minecraft-data` enchantment `category`) */
export declare function categoriesOf(name: string): string[];
/** `Collections.shuffle` with a java random */
export declare function shuffle<T>(list: T[], rnd: JavaRandom): void;
/**
 * Evaluates a loot table into a container of `size` slots: returns `[slot, stack]` pairs for the slots in `freeSlots` (default: all).
 * The stack size of each item is respected (a rolled count over the stack size is split over more slots).
 */
export declare function fillContainer(table: any, size: number, seed: bigint | number | undefined, env: LootEnv, freeSlots?: number[]): Array<[number, LootStack]>;
