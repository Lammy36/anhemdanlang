export interface BossBar {
    uuid: string;
    title: string;
    health: number;
    color: BossBarColor;
    dividers: BossBarDividers;
    flags: BossBarFlags;
}
export declare enum BossBarColor {
    PINK = 0,
    BLUE = 1,
    RED = 2,
    GREEN = 3,
    YELLOW = 4,
    PURPLE = 5,
    WHITE = 6
}
export declare enum BossBarDividers {
    NONE = 0,
    NOTCHES_6 = 1,
    NOTCHES_10 = 2,
    NOTCHES_12 = 3,
    NOTCHES_20 = 4
}
export declare enum BossBarFlags {
    NONE = 0,
    DARKEN_SKY = 1,
    DRAGON_BAR = 2,
    CREATE_FOG = 4
}
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Server {
        bossBars: Record<string, BossBar>;
        createBossBar: (uuid: string | undefined, title: string, health?: number, color?: BossBarColor, dividers?: BossBarDividers, flags?: BossBarFlags) => BossBar;
        updateBossBar: (bossBar: BossBar, updates: Partial<BossBar>) => void;
        removeBossBar: (bossBar: BossBar) => void;
    }
}
