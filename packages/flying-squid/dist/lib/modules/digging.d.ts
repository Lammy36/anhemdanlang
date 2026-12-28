import { Vec3 } from 'vec3';
import { Block } from 'prismarine-block';
import { CustomWorld } from './world';
export declare const player: (player: Player, serv: Server, { version }: Options) => void;
declare global {
    interface Player {
        debugDigChunkUpdate?: boolean;
        /**
         * Breaks one more block for the player, as if they had dug it with the item in the hand, but at once: plugins can cancel it (`dug_cancel`), the tool wears, the drops fall. For tools that break several blocks:
         * call it in `dug_done`, and mind that it emits `dug_done` too. `directionVector` points out of the side that was hit. False: nothing was broken.
         */
        digBlock: (position: Vec3, directionVector?: Vec3) => Promise<boolean>;
    }
    interface PlayerBehaviorInputMap {
        'item_drop': {
            _input: {
                blockDropPosition: Vec3;
                blockDropWorld: CustomWorld;
                blockDropVelocity: Vec3;
                blockDropId: number;
                blockDropDamage: number;
                blockDropCount: number;
                blockDropPickup: number;
                blockDropDeath: number;
            };
        };
        'breakAnimation': {
            _input: {
                lastState: number;
                state: number;
                start: () => void;
                timePassed: number;
                position: Vec3;
            };
        };
        'dug': {
            _input: {
                position: Vec3;
                block: Block;
                dropBlock: boolean;
                /** `item` when it is more than an id and a count, for example a tank with what is in it */
                drops: any[];
                directionVector: Vec3;
            };
        };
        'suspiciousDigStopped': {
            _input: {
                stop: boolean;
                expectedDiggingTime: number;
                actualDiggingTime: number;
                tooFast: boolean;
                tooFar: boolean;
                location: Vec3;
                digTimeDiff: number;
                digTimeAllowedThreshold: number;
            };
        };
    }
}
