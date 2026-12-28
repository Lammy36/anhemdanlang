import { Block } from 'prismarine-block';
export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => Promise<void>;
export type BreakTimeConfig = {
    toolNames: string[];
    blocks: {
        [stateId: number]: number;
        '*'?: number;
    };
    rawConfig?: any;
};
declare global {
    interface Server {
        customPlayersBreakTime: {
            [uuid: string]: BreakTimeConfig;
        };
        customSetPlayerBreakTime: (uuid: string, config: Partial<BreakTimeConfig>) => void;
        customRemovePlayerBreakTime: (uuid: string) => void;
    }
    interface Player {
        customGetBreakTime: (block: Block) => number | undefined;
    }
}
