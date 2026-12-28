export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Server {
        sendTitle: (player: Player, title: any, subtitle?: any, fadeIn?: number, stay?: number, fadeOut?: number) => void;
        sendTitleText: (player: Player, title: any) => void;
        sendSubtitle: (player: Player, subtitle: any) => void;
        setTitleTimes: (player: Player, fadeIn?: number, stay?: number, fadeOut?: number) => void;
        sendActionBar: (player: Player, message: any) => void;
        clearTitle: (player: Player) => void;
        resetTitle: (player: Player) => void;
    }
}
