export declare const server: (serv: Server, options: Options) => {
    lastSyncRequests: Map<string, {
        time: number;
        requestId: number;
    }>;
    nextRequestId: number;
    /** @internal */
    requestSync: (player: Player) => void;
    handleSyncResponse: (player: Player, data: {
        data: string;
    }) => void;
};
export declare const player: (player: Player, serv: Server, options: Options) => void;
declare global {
    interface Server {
        customSync: ReturnType<typeof server>;
    }
    interface Options {
        clientCheckSync?: boolean;
    }
}
