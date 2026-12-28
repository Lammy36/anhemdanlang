export declare const server: (serv: Server) => void;
export interface FakePlayerOptions {
    username: string;
    uuid?: string;
}
declare global {
    interface Server {
        /**
         * Create a fake/AI player that appears like a real player
         * @param options Configuration for the fake player
         */
        createFakePlayer: (options: FakePlayerOptions) => Promise<Player | undefined>;
    }
    interface Player {
        isFake?: boolean;
    }
}
