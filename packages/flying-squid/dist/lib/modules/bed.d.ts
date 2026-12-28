import { Vec3 } from 'vec3';
/**
 * Beds set the respawn point (Java: right click, "Respawn point set"). Simplified sleeping: at night the click also skips to the morning, there is no lying-in-bed animation
 * and no wait for the other players. In the Nether and the End beds do nothing here (vanilla: they explode). A respawn goes to the bed while it is still there with free space
 * above it, else to the world spawn (vanilla "Your home bed was missing or obstructed"). The bed is saved in the player data (`SpawnX/Y/Z`, `SpawnDimension`).
 */
export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
declare global {
    interface Player {
        /** position of the bed that sets the respawn point (overworld), saved in the player data */
        bedSpawn?: Vec3;
        /** position a respawn puts the player at: the bed while it exists, else the spawn point */
        respawnPosition: () => Promise<Vec3>;
    }
}
