import { Vec3 } from 'vec3';
export declare const player: (player: Player) => void;
export declare const entity: (entity: Entity, serv: Server) => void;
declare global {
    interface Player {
        lastTeleportId: number;
        validateNextPosition?: Vec3;
        "sendAbilities": () => void;
        /** Position we're expecting the client to move to after teleport */
        pendingTeleport?: {
            position: Vec3;
            teleportId: number;
        };
    }
    interface Entity {
        /** ID of entity on server */
        id: number;
        /** Current position (currently in fixed position (x32 what you'd expect) so do entity.position.scaled(1/32) to get normal position) */
        position: Vec3;
        /** Used to calculate collisions for server-side entities */
        size: Vec3;
        knownPosition: Vec3;
        /** Yaw of entity (rotation looking up and down) */
        yaw: number;
        /** Pitch of entity (rotation sideways) */
        pitch: number;
        "teleport": (pos: Vec3) => void;
        /** sends the current position as an absolute position to the clients nearby (resync of clients that predict movement) */
        sendAbsolute: () => void;
    }
    interface PlayerBehaviorInputMap {
        'move': {
            _input: {
                position: Vec3;
                onGround: boolean;
                teleport: boolean;
            };
        };
        'look': {
            _input: {
                yaw: number;
                pitch: number;
                onGround: boolean;
            };
        };
    }
}
