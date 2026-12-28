import { Vec3 } from 'vec3';
export declare const player: (player: Player, serv: Server, { version }: Options) => void;
export declare const server: (serv: Server, { version, worldFolder, noWorldRegion }: Options) => void;
declare global {
    interface Server {
        /** standable position in `world` for a player coming from `from` in `fromWorld` (nether coordinates are 1:8) */
        worldEntryPoint: (world: any, fromWorld: any, from: Vec3) => Promise<Vec3>;
        /** writes the registered nether portals of all worlds to `<worldFolder>/flyingsquid-portals.json` (only when changed) */
        savePortals: () => Promise<void>;
        /** nearest registered portal of `world` within `radius` blocks of (x, z) - a new nether portal is built when there is none; returns the standing position */
        netherPortalNear: (world: any, x: number, z: number, radius: number) => Promise<Vec3>;
    }
}
