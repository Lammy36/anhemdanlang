export type WorldWarp = {
    name: string;
    /**
     * @default world
     */
    world?: string;
    x: number;
    y: number;
    z: number;
    yaw?: number;
    pitch?: number;
    lastowner?: string;
    /** Not shown in the world & faded in map */
    disabled?: boolean;
    color?: string;
};
export declare const server: (serv: Server, options: Options) => Promise<void>;
declare global {
    interface Server {
        warps: WorldWarp[];
        setWarp: (warp: WorldWarp) => Promise<void>;
        removeWarp: (name: string) => Promise<void>;
    }
}
