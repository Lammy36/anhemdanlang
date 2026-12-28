import { Vec3 } from 'vec3';
import { CustomWorld } from './world';
/** `dig.stone` -> `block.stone.place`, `note.harp` -> `block.note_block.harp` (1.13+) / `block.note.harp`; resource names pass unchanged */
export declare function resourceSoundName(name: string, flattening: boolean): string;
export declare const server: (serv: Server) => void;
export declare const player: (player: Player, serv: Server) => void;
export declare const entity: (entity: Entity, serv: Server) => void;
interface SavedSound {
    soundName: string;
    soundCategory: number;
}
interface PlaySoundOptions {
    whitelist?: any;
    blacklist?: any[];
    radius?: number;
    volume?: number;
    pitch?: number;
    soundCategory?: number;
    /** Optional ID to save the sound for later stopping */
    saveId?: string;
    /** Custom options to be added to sound name in parentheses as JSON */
    customClientOptions?: Record<string, any>;
}
interface PlayNoteBlockOptions {
    instrument?: string;
    particle?: boolean;
}
declare global {
    interface Player {
        /** Stores saved sounds by ID for later stopping */
        savedSounds: Record<string, SavedSound>;
    }
    interface Server {
        /** Plays `sound` (string, google "minecraft sound list") to all players in `opt.radius`.
         * If position is null, will play at the location of every player (taking into account whitelist and blacklist).
         *
         * Opt:
         * - whitelist: Array of players that can hear the sound (can be a player object)
         * - blacklist: Array of players who cannot hear the sound
         * - radius: Radius that sound can be heard (in fixed position so remember to multiply by 32, default 32*32)
         * - volume: float from 0-1 (default 1.0)
         * - pitch: float from 0.5 to 2 (default 1.0)
         * - saveId: Optional ID to save the sound for later stopping
         * - customClientOptions: Custom options to be added to sound name in parentheses as JSON
         */
        'playSound': (sound: string, world: CustomWorld, position: Vec3 | null, opts?: PlaySoundOptions) => void;
        /** Plays noteblock in world at position. `pitch` is from 0-24 */
        "playNoteBlock": (pitch: number, world: CustomWorld, position: Vec3, opts?: PlayNoteBlockOptions) => void;
        /** Get pitch. `note` should be between 0-24 and your output is from 0.5 to 2.0 */
        "getNote": (note: number) => number;
        /** Stop a previously saved sound by its ID */
        "stopSound": (soundId: string) => void;
    }
    interface Player {
        /** Easy way to only play a sound for one player. Same opt as serv.playSound except no `whitelist`. */
        "playSound": (sound: string, opt?: PlaySoundOptions) => void;
        /** Stop a specific sound by ID or all sounds if no ID provided */
        "stopSound": (soundId?: string) => void;
    }
    interface Entity {
    }
}
export {};
