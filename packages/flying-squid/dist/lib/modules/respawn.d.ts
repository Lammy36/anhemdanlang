export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface PlayerBehaviorInputMap {
        'requestRespawn': {
            _input: {
                previousGameMode: number;
                dimension: number;
            };
        };
    }
}
