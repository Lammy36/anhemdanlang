export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Server {
        gamerules: Partial<NonNullable<NonNullable<Server['levelData']>['GameRules']>>;
    }
}
