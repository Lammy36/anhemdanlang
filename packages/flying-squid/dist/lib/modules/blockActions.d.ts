import type { Item } from 'prismarine-item';
import { Vec3 } from 'vec3';
import type { CustomWorld } from './world';
export declare const server: (serv: Server) => void;
declare global {
    interface Server {
        /**
         * Breaks a block like a player with `tool` would. Resolves to the items it gave (with what was in it), nothing when it cannot be broken or is protected.
         * They fall on the ground, with `drop: false` they are yours.
         */
        breakBlock: (world: CustomWorld, position: Vec3, options?: {
            tool?: Item | null;
            player?: Player;
            drop?: boolean;
        }) => Promise<Item[] | undefined>;
        /**
         * Places a block from an item where air, water or grass is. The count of the item is not changed. False when it is no block, or something or somebody is in the way.
         * `facing`: where a player would stand, a furnace looks there. `face`: the side of the other block that would be clicked, 1 is the top.
         */
        placeBlock: (world: CustomWorld, position: Vec3, item: Item, options?: {
            player?: Player;
            facing?: 'north' | 'south' | 'west' | 'east';
            face?: number;
        }) => Promise<boolean>;
        /** Moves a block with its own data and with what is in it, as another state of it if you like. At once: false when the way is not free, protected, or not loaded, and for one half of a door, bed, tall plant or double chest. Bedrock can be moved, ask `hardness` if you do not want that. */
        moveBlock: (world: CustomWorld, from: Vec3, to: Vec3, options?: {
            player?: Player;
            stateId?: number;
        }) => boolean;
    }
}
