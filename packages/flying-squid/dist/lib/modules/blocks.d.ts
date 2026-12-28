import type { BlockCause } from './blockData';
import { Vec3 } from 'vec3';
export declare const player: (player: Player, serv: Server) => void;
export declare const server: (serv: Server, { version }: Options) => void;
declare global {
    interface Server {
        isBlockAllowed?: (position: Vec3, stateId: number, source: {
            player?: Player;
            type: 'updateWorld' | 'getCreativeSlot' | 'placeBlock';
        }) => boolean;
        blacklistedBlocks?: Set<string>;
    }
    interface Player {
        /** change the block at position `position` to `blockType` and `blockData`
         *
         * this will not change the block for the user himself. It is mainly useful when a user places a block
         * and only needs to send it to other players on the server
         */
        'changeBlock': (position: Vec3, stateId: number, blockData?: any, notify?: boolean, cause?: BlockCause) => Promise<void>;
        /** change the block at position `position` to `blockType` and `blockData`
         *
         * this will not make any changes on the server's world and only sends it to the user as a "fake" or "local" block
         */
        'sendBlock': (position: Vec3, blockStateId: number) => any;
        /** Saves block in world and sends block update to all players of the same world. */
        'setBlock': (position: Vec3, stateId: number, cause?: BlockCause) => any;
        /** Set the block action at position `position` to `actionId` and `actionParam`.
         *
         * ``blockType`` is only required when the block at the location is a fake block.
         * This will only be caused by using ``player.sendBlock``.
         *
         * This will not make any changes to the server's world and only sends it to the user as a local action.
         */
        'sendBlockAction': (position: Vec3, actionId: number, actionParam: number, blockType: number) => Promise<void>;
        /** Sets a block action and sends the block action to all players in the same world.
         *
         * This will not make any changes to the server's world
         */
        'setBlockAction': (position: Vec3, actionId: number, actionParam: number) => any;
    }
    interface PlayerBehaviorInputMap {
        'sendBlock': {
            _input: {
                position: Vec3;
            };
        };
        'sendBlockAction': {
            _input: {
                position: Vec3;
                actionId: number;
                actionParam: number;
                blockType: number;
            };
        };
    }
}
