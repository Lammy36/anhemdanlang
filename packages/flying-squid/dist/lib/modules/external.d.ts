export declare const server: (serv: Server, settings: Options) => void;
export declare const player: (player: Player, serv: Server) => void;
export declare const entity: (entity: Entity, serv: Server) => void;
export type Plugin = {
    id: number;
    name: string;
    server: any;
    player?: any;
    entity?: any;
    settings: any;
    enabled: boolean;
};
declare global {
    interface Server {
        /** List of all built-in plugins. */
        "modules": Record<string, Plugin>;
        plugins: Record<string, Plugin>;
        "addPlugin": (name: string, plugin: Plugin, options?: any) => void;
    }
    interface Entity {
        /** Gets object that stores data, personalized per plugin. Returns null if plugin does not exist.
         *
         * Shortcut for: entity.pluginData[pluginName];
         */
        'getData': (pluginName: any) => any;
    }
}
