export interface PlayerStatsStore {
    stats: {
        totalPlayedMs: number;
        totalPlacedBlocks: number;
        longestSessionMs: number;
    };
    meta?: {
        firstLoginMs?: number;
        lastLoginMs?: number;
        username?: string;
    };
}
export declare const server: (serv: Server, options: Options) => void;
export declare const player: (player: Player, serv: Server, options: Options) => void;
declare global {
    interface Server {
        playerStores: Map<string, PlayerStatsStore>;
        totalJoinsOnStart: number;
        getPlayerData: (uuid: string) => PlayerStatsStore;
        updatePlayerData: (uuid: string, updater: Partial<PlayerStatsStore> | ((data: PlayerStatsStore) => void)) => void;
        getAllPlayerData: () => Promise<Array<{
            uuid: string;
            data: PlayerStatsStore;
        }>>;
        loadPlayerDataFromDisk: (uuid: string) => Promise<boolean>;
        savePlayerDataToDisk: (uuid: string) => Promise<void>;
        saveAllPlayerDataToDisk: () => Promise<void>;
    }
    interface Player {
        db: PlayerStatsStore;
        dataLoaded: boolean;
        isFresh: boolean;
        _sessionStartMs: number;
    }
    interface ServerDatabase {
    }
}
