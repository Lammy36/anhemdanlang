import { Block } from 'prismarine-block';
export declare const server: (serv: Server) => void;
declare global {
    interface Server {
        getCommandBlockData: (commandBlock: Block) => {
            Command: string;
            LastOutput: string;
            TrackOutput: Number;
            SuccessCount: number;
            CustomName: string;
            powered: boolean;
            conditionMet: boolean;
            UpdateLastExecution?: boolean;
            LastExecution?: number;
        } | undefined;
    }
}
