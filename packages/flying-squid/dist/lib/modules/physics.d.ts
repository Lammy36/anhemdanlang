import { Vec3 } from 'vec3';
export declare const entity: (entity: Entity, serv: Server, { version }: Options) => void;
export declare const server: (serv: Server) => void;
declare global {
    interface Entity {
        /** Gravity of entity (non-players) to calculate physics. */
        gravity: Vec3;
        /** Deceleration (blocks/s^2) of the horizontal velocity while standing on something */
        friction: Vec3;
        /** Flying entities (blaze, dragon) ignore liquids; with `noGravity` they stay in the air */
        isFlyer?: boolean;
        /** No gravity (flying mobs, projectiles that fly straight) */
        noGravity?: boolean;
        inWater?: boolean;
        inLava?: boolean;
    }
}
