import { Vec3 } from 'vec3';
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Server {
        endFight: {
            readonly dragon?: Entity;
            readonly crystals: Entity[];
            readonly killed: boolean;
        };
        /** 5x5 obsidian platform where players arrive in the End (100, 48, 0) */
        makeEndPlatform: () => Promise<void>;
        /** exit portal (bedrock fountain, torches, optionally the dragon egg) on the middle island */
        buildExitPortal: (world: any, egg?: boolean) => Promise<void>;
        /** an entity without own physics and without item data (end crystals) */
        spawnPlain: (names: string[], world: any, position: Vec3, velocity: Vec3, owner?: Entity, size?: number) => Entity | undefined;
    }
}
