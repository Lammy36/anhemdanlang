import { Client } from 'minecraft-protocol';
export declare const server: (serv: Server, options: Options) => void;
export declare const player: (player: Player, serv: Server, settings: Options) => Promise<void>;
declare global {
    interface Options {
        /** ender pearls given to a new player of a survival world, in the first hotbar slot (default 16, `false` = none) */
        startingPearls?: number | false;
    }
    interface Server {
        _addPlayer: (client: Client, assignProps?: {
            isFake?: boolean;
        }) => Promise<Player | undefined>;
    }
    interface Player {
        loadedChunks: Record<string, boolean>;
        /** The username of the player */
        username: string;
        /** Optional display name of the player */
        displayName?: string;
        /** Get the display name of the player, falls back to username if not set
         * @param location Optional location where the display name will be used (e.g. 'chat', 'tab', 'log')
         */
        getDisplayName: (location?: string) => string;
        /** set player gameMode to `gameMode` */
        "setGameMode": (gameMode: any) => void;
        /** login */
        "login": () => Promise<void>;
        stopChunkUpdates: boolean;
        serv: Server;
    }
    interface Options {
        /** Whether to use in-memory storage when worldFolder is falsey. Defaults to true. */
        useInMemoryStorage?: boolean;
    }
}
