export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Player {
        enableFallDamage: boolean;
    }
}
