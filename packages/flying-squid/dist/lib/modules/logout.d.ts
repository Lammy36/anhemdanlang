export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server, { worldFolder }: Options) => void;
declare global {
    interface Server {
        /**
         * Stop and dispose the server
         */
        "quit": (reason?: string) => Promise<void>;
    }
    interface Player {
    }
}
