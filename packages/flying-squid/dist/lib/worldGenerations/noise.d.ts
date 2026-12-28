/**
 * Minecraft 26.3 noise worldgen (`minecraft:noise`) chunk generator (package minecraft-worldgen); external worldgen datapacks are optional layers on top of the vanilla data.
 *
 * Options (on top of the usual `version`, `seed`, `minY`, `worldHeight`, `getRenamedData`):
 *  - `jars`: datapack jars in priority order, lowest first (default: vanilla client.jar + the external datapack jar, see
 *    `minecraft-worldgen` `src/data/registry.ts`).
 *  - `dimension`: `overworld` (default) | `nether` | `end`; selects the noise settings, the biome source and the chunk column size
 *    (overworld -64..320, nether / end 0..256 like their dimension types).
 *  - `preset` (overworld only): `default` | `amplified` | `large_biomes` | `caves` | `floating_islands` (vanilla noise settings of the same name).
 *  - `settings`: explicit noise settings id (overrides `dimension` / `preset`).
 *  - `recipe`: custom dimension, see minecraft-worldgen `src/recipe` and docs/worlds.md: a built-in name (`mining` | `islands` | `chaos`), `{ builtin, options }`,
 *    `{ script: '/path/recipe.js', options }` or a complete recipe object. A built-in recipe name is also accepted as `preset`.
 *  - `workers`: worker_threads used for generation (default min(4, cpus-1), env `MC_WORLDGEN_WORKERS`; 0 = in-process).
 *  - `workerFactory` (browser hosts): `(index) => new Worker(...)`; chunks are then generated in Web Workers (count: `workers`,
 *    default min(4, hardwareConcurrency-1)). The worker script is `minecraft-worldgen/dist/worker/web-entry` bundled by the host. The datapack zip
 *    URL(s) (`globalThis.__MC_WORLDGEN_DATAPACK_URL`: string, string[] or a function returning them) are passed to the workers, which fetch it themselves.
 */
declare function generation(options?: any): {
    (chunkX: number, chunkZ: number): Promise<any>;
    strongholds(limit?: number): Promise<Array<[number, number]>>;
    spawnPosition(): Promise<{
        x: number;
        z: number;
    } | undefined>;
    dispose(): Promise<void>;
};
export = generation;
