import { Vec3 } from 'vec3';
import type { Item } from 'prismarine-item';
import { ContainerStore } from '../containers/store';
/** `items` and `set` work at once: no one can take an item between reading and writing it */
export interface ContainerAccess {
    kind: string;
    parts: Vec3[];
    size: number;
    /** false when the container was broken or its chunk was unloaded: what is written then is lost */
    valid: () => boolean;
    /** the slots now; the same array as before when nothing changed. Do not write into it */
    items: () => ReadonlyArray<Item | null>;
    /** no shulker boxes in shulker boxes */
    accepts: (item: Item) => boolean;
    /** writes a slot; players that look into the container see it */
    set: (slot: number, item: Item | null) => void;
}
export declare const server: (serv: Server, options: Options) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Server {
        /** contents of containers: the store of block entities, loot tables and recipes */
        containers: ContainerStore;
        /** opens the container block at `pos` for the player (chest, barrel, shulker box, hopper, dispenser, dropper, ender chest); false when there is none */
        openContainer: (player: Player, world: any, pos: Vec3) => Promise<boolean>;
        /**
         * The container block at `pos` for code that moves items, such as a pipe: chest (both halves of a double one), barrel, shulker box, hopper, dispenser, dropper.
         * Nothing when there is none. Ask again after a while, or when it is not `valid` any more: a chest can become a double one.
         */
        containerAt: (world: any, pos: Vec3) => Promise<ContainerAccess | undefined>;
    }
    interface Player {
        /** the ender chest of the player (27 slots), saved with the player */
        enderChest: Array<Item | null>;
    }
    interface Options {
        /** zips / jars with `data/<ns>/loot_table` and `recipe` (default: the vanilla client jar of minecraft-worldgen, see GameData) */
        gameDataJars?: string[];
        /** loot tables given directly (`{ 'minecraft:chests/foo': {...} }` or a function) */
        lootTables?: Record<string, any> | ((id: string) => any);
    }
}
