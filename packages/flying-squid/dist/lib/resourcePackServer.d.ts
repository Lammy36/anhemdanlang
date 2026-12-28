import type { ResourcePackConfig } from './modules/resourcePack';
export declare const serveWithExpress: (resourcePackPath: string, config?: {
    port?: number;
    host?: string;
    force?: boolean;
    promptMessage?: string;
}) => Promise<ResourcePackConfig>;
