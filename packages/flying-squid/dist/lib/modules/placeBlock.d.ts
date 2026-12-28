import { Block } from 'prismarine-block';
import { Vec3 } from 'vec3';
import { Item } from 'prismarine-item';
export declare const server: (serv: Server, { version }: Options) => void;
export declare const player: (player: Player, serv: Server, { version }: Options) => void;
type MaybePromise<T> = T | Promise<T>;
declare global {
    interface Server {
        /** Register a handler that will be called when an item of type `name` is called to place a block.
         *
         * The argument given to the handler is an object containing the held item that triggered the event, the direction (face) on which the player clicked, the angle of the player around the placed block. It should return an object containing the id and data of the block to place.
         */
        'onItemPlace': (name: string, handler: (data: {
            item: Item;
            direction: number;
            angle: number;
            player: Player;
            referencePosition: Vec3;
            placedPosition: Vec3;
            directionVector: Vec3;
            properties: any;
        }) => MaybePromise<{
            id: number;
            data: number;
        } | void>, warn?: boolean) => void;
        'onItemUse': (name: string, handler: (data: {
            item: Item;
            slot: number;
            player: Player;
        }) => void) => void;
        itemUseHandlers: Map<number, (data: {
            item: Item;
            slot: number;
            player: Player;
        }) => void>;
        /** Register a handler that will be called when a player interact with a block of type `name`.
         *
         * The argument given to the handler is an object containing the clicked block and the player. It should return true if the block interaction occurred and the block placement should be cancelled.
         */
        'onBlockInteraction': (name: string, handler: (data: {
            block: Block;
            player: Player;
        }) => boolean | Promise<boolean>) => void;
    }
}
export {};
