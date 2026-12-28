import { Vec3 } from 'vec3';
/** look direction of a player (the server keeps player yaw / pitch as protocol bytes) */
export declare const lookDirection: (player: Player) => Vec3;
export declare const server: (serv: Server, options: Options) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Entity {
        /** moved by its own module (projectiles), not by the entity physics */
        customMotion?: boolean;
        burnUntil?: number;
    }
    interface Server {
        /** sets the target on fire for a few seconds (1 half heart per second, none for creative players) */
        ignite: (target: Entity, seconds: number) => void;
        /** block position (x, z) of the stronghold nearest to a point of a world, if it has any */
        nearestStronghold: (world: any, x: number, z: number) => Promise<[number, number] | undefined>;
        releaseBow: (player: Player) => void;
    }
    interface Player {
        bowStart?: number;
    }
}
