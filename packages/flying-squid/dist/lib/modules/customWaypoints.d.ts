export declare const server: (serv: Server) => {
    waypoints: Record<string, Waypoint>;
    addWaypoint: (id: string, waypoint: Waypoint, players?: Player[]) => void;
    removeWaypoint: (id: string) => void;
};
export declare const player: (player: Player, serv: Server) => Promise<void>;
export type Waypoint = {
    x: number;
    y: number;
    z: number;
    minDistance?: number;
    label?: string;
    color?: number;
    _players?: string[];
};
declare global {
    interface Server {
        customWaypoints: ReturnType<typeof server>;
    }
}
