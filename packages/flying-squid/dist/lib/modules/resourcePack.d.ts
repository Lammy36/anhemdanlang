export interface ResourcePackConfig {
    url: string;
    hash?: string;
    force?: boolean;
    promptMessage?: string | Record<string, any>;
}
export type ResourcePackSet = ResourcePackConfig & {
    autoHash?: boolean;
};
export declare const server: (serv: Server, options: Options) => void;
declare global {
    interface Server {
        setResourcePack: (config: ResourcePackConfig) => Promise<ResourcePackConfig>;
        getCurrentResourcePack: () => ResourcePackConfig | null;
    }
    interface Options {
        resourcePack?: ResourcePackSet;
    }
}
