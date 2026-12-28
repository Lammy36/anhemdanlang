import { Chunk, World } from 'prismarine-world/types/world';
import { LevelDatFull } from 'prismarine-provider-anvil/src/level';
import { Vec3 } from 'vec3';
import type { BlockCause } from './blockData';
export declare const server: ServerModule;
export declare const player: (player: Player, serv: Server, settings: Options) => void;
export type WorldEnvironment = 'normal' | 'nether' | 'end';
export interface WorldSpec {
    name: string;
    /** client dimension type of the world (default normal) */
    environment?: WorldEnvironment;
    /** generator name (see generations.js; default: the server generator, nether/end variants for noise) */
    generator?: string;
    seed?: number | bigint | string;
    /** noise generator overworld preset: default | amplified | large_biomes | caves | floating_islands, or a built-in recipe (classic, mining, islands, ...) */
    preset?: string;
    /** noise generator custom dimension: built-in recipe name (`mining` | `islands` | `chaos`), `{ builtin, options }`, `{ script, options }` or a recipe object (see docs/worlds.md) */
    recipe?: string | Record<string, any>;
    /** extra generator options */
    options?: Record<string, any>;
}
export interface CustomWorld extends World {
    /** block positions (x, z) of the strongholds of this world, `limit` = first rings only (noise generator, overworld) */
    strongholds?: (limit?: number) => Promise<Array<[number, number]>>;
    /** block x/z of the world spawn from the climate (noise generator, overworld; vanilla's spawn chunk) */
    spawnPosition?: () => Promise<{
        x: number;
        z: number;
    } | undefined>;
    /** releases the chunk generator (worker side caches) */
    disposeGenerator?: () => Promise<void>;
    blockEntityData: Record<string, any>;
    portals: any[];
    seed: number | bigint;
    generatorName: string;
    environment: WorldEnvironment;
    /** dimension id used in respawn packets: -1 nether, 0 overworld, 1 end */
    dimensionId: number;
    worldName: string;
}
export declare const usedServerPathsV1: string[];
declare global {
    interface Options {
        /** Extra worlds created at startup (also creatable with `/mv create`): `{ name, environment: 'normal' | 'nether' | 'end', generator?, seed?, preset? }` */
        worlds?: WorldSpec[];
        /**
         * @default false
         * Whether to broadcast a message when the server saves.
         */
        broadcastSaves?: boolean;
    }
    interface Server {
        /** removes the saved chunks of an extra world (the world must not be loaded) */
        deleteWorldData: (name: string) => void;
        /** Global spawn and respawn point for every player */
        spawnPoint?: Vec3;
        /** Parsed level.dat of the loaded world (only if worldFolder is specificed) */
        levelData?: Partial<LevelDatFull>;
        worlds: Record<string, CustomWorld>;
        /** Contains the overworld world. This is where the default spawn point is */
        "overworld": CustomWorld;
        /** Contains the nether world. This **WILL** be used when a player travels through a portal if they are in the overworld! */
        "netherworld": CustomWorld;
        /** The End world (dimension id 1) */
        "endworld": CustomWorld;
        /** Spec each registered world was created from (name -> spec) */
        worldSpecs: Record<string, WorldSpec>;
        /** Creates, registers and returns a new world (Multiverse-style: any number of worlds, each with an environment and a generator) */
        createWorld: (spec: WorldSpec) => CustomWorld;
        /** Unregisters a world (players inside are moved to the overworld); core worlds cannot be removed */
        removeWorld: (name: string) => Promise<void>;
        /** `dimension` and `worldName` fields of the login / respawn packet for a world */
        worldClientInfo: (world: CustomWorld, dimension?: number) => {
            dimension: any;
            worldName: string;
        };
        /** `worldState` (SpawnInfo) of the login / respawn packet of 1.20.2+ */
        worldState: (world: any, gameMode: number, previousGameMode: number | undefined, dimension?: number) => any;
        /**
         * Saves block in world and sends block update to all players of the same world. In a loaded chunk the block can be read right after the call, without waiting for it.
         * `cause` is for blocks with own data, see `serv.blockData`.
         */
        "setBlock": (world: CustomWorld, position: Vec3, stateId: number, cause?: BlockCause) => Promise<void>;
        /** Sends a block action to all players of the same world. */
        "setBlockAction": (world: CustomWorld, position: Vec3, actionId: number, actionParam: any) => Promise<void>;
        /** Alias to serv.overworld.seed (64-bit; bigint for seeds past 2^53) */
        seed: number | bigint;
        writeLevelDat: () => Promise<void>;
        "overworldOriginalGenerator": (chunkX: number, chunkZ: number) => any;
        "overworldGeneratorOverride"?: (chunkX: number, chunkZ: number, generationOptions: any) => any;
    }
    interface Player {
        sendingChunksAbortController?: AbortController;
        /** If `worldFolder` option is set, save player's data into `<worldFolder>/playerdata/<UUID>.dat`. Returns promise.
         * Example: save all players data to disk:
         *
         * ```js
         * for (const player of serv.players) {
         *   player.save()
         * }
         * ```
         */
        'save': () => Promise<any>;
        "sendChunk": (chunkX: number, chunkZ: number, column: any) => Promise<void>;
        /** The world object which the player is in (use serv.overworld, serv.netherworld, serv.endworld, or a custom world). Options:
         *
         * - gamemode: Gamemode of the world (Default is player gamemode)
         * - difficulty: Difficulty of world. Default is 0 (easiest)
         * - dimension: Dimension of world. 0 is Overworld, -1 is Nether, 1 is End (Default is 0)
         */
        'changeWorld': (world: any, opt: any) => Promise<void>;
    }
    interface PlayerBehaviorInputMap {
        'sendChunk': {
            _input: {
                x: number;
                z: number;
                chunk: Chunk;
            };
        };
    }
}
