import { Vec3 } from 'vec3';
import { CustomWorld } from './world';
import { IndexedData } from 'minecraft-data';
export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server, { basePositionAntiCheat, positionAntiCheatNotifyPlayer }: Options) => void;
export declare function isPlayerInsideBlock(player: Player, serv: Server, position: Vec3): boolean;
export interface SpeedValidationResult {
    isValid: boolean;
    reason: string;
    distanceSquared: number;
    speedLimit: number;
    currentVelocitySquared: number;
}
export declare function validateMovementSpeed(player: Player, lastPosition: Vec3, newPosition: Vec3): SpeedValidationResult;
export declare function findSafePosition(playerWorld: CustomWorld, mcData: IndexedData, attemptedPosition: Vec3): Vec3 | undefined;
export declare function isInsideStrict(pos: Vec3, box: AABB): boolean;
export declare function isInsideExpanded(pos: Vec3, box: AABB, threshold?: number): boolean;
export declare function clampToAABBFromDirection(pos: Vec3, box: AABB): Vec3;
export declare function clamp(v: number, min: number, max: number): number;
export declare function distanceToAABB(p: Vec3, box: AABB): number;
export declare function dist1D(v: number, min: number, max: number): number;
export type AABB = {
    min: Vec3;
    max: Vec3;
};
declare global {
    interface Options {
        basePositionAntiCheat?: boolean;
        positionAntiCheatNotifyPlayer?: boolean;
    }
    interface Player {
        debugMovementSpeed?: boolean;
    }
    interface Server {
        safeZones: AABB[];
        resetSafeZones: () => void;
        addSafeZones: (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => void;
        onSafeZoneViolation?: (player: Player) => Vec3 | void;
    }
}
