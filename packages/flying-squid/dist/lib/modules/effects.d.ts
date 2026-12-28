export declare const entity: (entity: Entity, serv: Server) => void;
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Entity {
        "effects": Record<string, {
            amplifier: number;
            duration: number;
            particles: boolean;
            end: number;
            timeout?: NodeJS.Timeout;
        } | null>;
        "addEffect": (effectId: number, opt?: {
            amplifier?: number;
            duration?: number;
            particles?: boolean;
            whitelist?: Entity[];
            blacklist?: Entity[];
            override?: boolean;
        }) => boolean;
        removeEffect: (effectId: number, opt?: {
            whitelist?: Entity[];
            blacklist?: Entity[];
        }) => void;
    }
}
