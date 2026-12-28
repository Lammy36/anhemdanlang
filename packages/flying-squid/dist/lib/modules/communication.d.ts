import { Vec3 } from 'vec3';
import { ServerPacketBridger } from 'mc-bridge';
import { ClientOnMap, ClientWriteMap } from 'mc-bridge/dist/protocol.generated';
export declare const server: (serv: Server, options: Options) => void;
export declare const entity: (entity: Entity, serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
export type PacketProcessor<T = any> = (packet: T, packetName: string) => any;
declare global {
    interface Server {
        toClientPacketProcessors: Record<string, PacketProcessor[]>;
        addToClientPacketProcessor: <T extends keyof ClientOnMap>(packet: T | null, processor: PacketProcessor<T extends keyof ClientWriteMap ? ClientWriteMap[T] : any>) => void;
        "_writeAll": (packetName: string, packetFields: any) => void;
        "_writeArray": (packetName: string, packetFields: any, players: Player[]) => void;
        '_writeNearby': (packetName: string, packetFields: any, loc: {
            world: Player['world'];
            position: Vec3;
            radius?: number;
        }) => void;
        /** Returns array of players within loc. loc is a required paramater. The object contains:
         *
         * * world: World position is in
         * * position: Center position
         * * radius: Distance from position
         */
        'getNearby': (params: {
            world: Player['world'];
            position: Vec3;
            radius?: number;
        }) => Player[];
        "getNearbyEntities": (params: {
            world: Player['world'];
            position: Vec3;
            radius?: number;
        }) => Entity[];
        "bridge": ServerPacketBridger;
    }
    interface Entity {
        /** Gets all entities nearby (within entity.viewDistance) */
        "getNearby": () => Entity[];
        /** Gets every player other than self (all players if entity is not a player) */
        "getOtherPlayers": () => Player[];
        /**
         * Get every other entity other than self
         * Should not be used repeatedly as it is a slow operation
    
         */
        "getOthers": () => Server['entities'];
        /** Gets all nearby players regardless of what client thinks */
        "getNearbyPlayers": (radius?: number) => Player[];
        /** Gets all nearby players that client can see */
        "nearbyPlayers": (radius?: number) => Player[];
        "_writeOthers": (packetName: any, packetFields: any) => void;
        "_writeOthersNearby": (packetName: any, packetFields: any) => void;
        "_writeNearby": (packetName: any, packetFields: any) => void;
    }
    interface Player {
        "bridge": ServerPacketBridger;
        "writePacket": <T extends keyof ClientOnMap>(packetName: T, data: ClientOnMap[T]) => void;
        onPacket: <T extends keyof ClientWriteMap>(packetName: T, callback: (data: ClientWriteMap[T]) => void) => (() => void);
    }
}
