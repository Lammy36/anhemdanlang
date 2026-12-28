import { DataRegistry } from 'minecraft-worldgen/dist/data/registry';
/**
 * Vanilla game data the server needs at run time and `minecraft-data` does not have: loot tables and cooking recipes (smelting, blasting, smoking).
 * It reads the datapack layers like minecraft-worldgen does (a `DataRegistry`):
 *  1. the vanilla client jar (node: `MC_WORLDGEN_VANILLA_JAR` / `~/.cache/mc-worldgen/client.jar`, or `options.gameDataJars`),
 *  2. zip URL(s) of `globalThis.__MC_GAMEDATA_URL` (browser hosts; a string, a list or a function returning one; a JSON bundle of `data/minecraft/loot_table/chests/*` and the cooking
 *     `data/minecraft/recipe/*` files (`{ "<path>": json }`, about 10 KB gzipped) or a zip of them is enough, it is not the worldgen pack),
 *  3. datapack zips in `<worldFolder>/datapacks/`,
 *  4. `options.lootTables` (`{ 'minecraft:chests/foo': {...} }` or a function) which wins over everything.
 * Without any of them loot tables are unknown (chests with a `LootTable` stay as they are) and a built-in list of the vanilla cooking recipes is used.
 */
export interface CookingRecipe {
    kind: 'smelting' | 'blasting' | 'smoking' | 'campfire_cooking';
    /** item names without namespace, or `#tag` ids */
    ingredients: string[];
    result: string;
    count: number;
    /** ticks in a plain furnace (blast furnace / smoker take half) */
    time: number;
    experience: number;
}
export declare class GameData {
    private readonly options;
    private readonly renamed?;
    readonly registry: DataRegistry;
    private loaded;
    get isLoaded(): boolean;
    /** resolves when the datapack layers are read; `lootTable` / `recipes` work after that */
    readonly ready: Promise<void>;
    private recipeCache?;
    constructor(options: {
        gameDataJars?: string[];
        worldFolder?: string | false;
        lootTables?: Record<string, any> | ((id: string) => any);
        version: string;
    }, renamed?: ((kind: "items", name: string) => string) | undefined);
    private load;
    /** parsed loot table (`minecraft:chests/simple_dungeon`), undefined when unknown */
    lootTable(id: string): any | undefined;
    /** ids of every known loot table (options, jars, datapacks, __MC_GAMEDATA_URL), for /loot completion */
    lootTableIds(): string[];
    itemTag(id: string): string[];
    /** all cooking recipes (datapack ones, else the built-in vanilla list) */
    recipes(): CookingRecipe[];
}
/** burn time in ticks of a furnace fuel (vanilla `FuelValues`); 0 when the item is not a fuel */
export declare function fuelTicks(name: string): number;
