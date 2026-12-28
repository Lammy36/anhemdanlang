export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server, settings: Options) => void;
declare global {
    interface Server {
        /** Broadcasts `message` to all the players with the optional `color`. */
        "broadcast": (message: any, opt?: {
            whitelist?: any;
            blacklist?: any[];
            system?: boolean;
        }) => void;
        "chatColor": {
            black: "&0";
            dark_blue: "&1";
            dark_green: "&2";
            dark_cyan: "&3";
            dark_red: "&4";
            purple: "&5";
            dark_purple: "&5";
            gold: "&6";
            gray: "&7";
            dark_gray: "&8";
            blue: "&9";
            green: "&a";
            aqua: "&b";
            cyan: "&b";
            red: "&c";
            pink: "&d";
            light_purple: "&d";
            yellow: "&e";
            white: "&f";
            random: "&k";
            obfuscated: "&k";
            bold: "&l";
            strikethrough: "&m";
            underlined: "&n";
            underline: "&n";
            italic: "&o";
            italics: "&o";
            reset: "&r";
        };
        "color": {
            black: "§0";
            dark_blue: "§1";
            dark_green: "§2";
            dark_cyan: "§3";
            dark_red: "§4";
            purple: "§5";
            dark_purple: "§5";
            gold: "§6";
            gray: "§7";
            dark_gray: "§8";
            blue: "§9";
            green: "§a";
            aqua: "§b";
            cyan: "§b";
            red: "§c";
            pink: "§d";
            light_purple: "§d";
            yellow: "§e";
            white: "§f";
            random: "§k";
            obfuscated: "§k";
            bold: "§l";
            strikethrough: "§m";
            underlined: "§n";
            underline: "§n";
            italic: "§o";
            italics: "§o";
            reset: "§r";
        };
    }
    interface Player {
        /** sends `message` to the player */
        "chat": (message: any) => void;
    }
    interface PlayerBehaviorInputMap {
        'command': {
            _input: {
                command: string;
            };
        };
        'chat': {
            _input: {
                message: string;
                prefix: string;
                text: string;
                whitelist: Player[];
                blacklist: Player[];
            };
        };
    }
}
