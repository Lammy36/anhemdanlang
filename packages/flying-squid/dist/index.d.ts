import './types';import { Client } from 'minecraft-protocol';
import { supportedVersions } from './lib/version';
import Command from './lib/command';
import { Server as ProtocolServer } from 'minecraft-protocol';
import { IndexedData } from 'minecraft-data';
import PrismarineItem from 'prismarine-item';
import PrismarineBlock from 'prismarine-block';
import './types';
import './modules';
export interface FullServer extends Server {
}
export interface FullPlayer extends Player {
}
export interface FullEntity extends Entity {
}
export interface ServerEventsMap extends ServerEvents {
}
export interface PlayerEventsMap extends PlayerEvents {
}
export type InputOptions = Partial<Options> & Pick<Options, 'version'>;
export declare function createMCServer(options: InputOptions): FullServer;
export { supportedVersions };
type Cleanup = () => void;
type MaybePromise<T> = T | Promise<T>;
declare global {
    interface Server {
        PrismarineItem: ReturnType<typeof PrismarineItem>;
        PrismarineBlock: ReturnType<typeof PrismarineBlock>;
        commands: Command;
        pluginsReady: boolean;
        _server: ProtocolServer;
        supportFeature: IndexedData['supportFeature'];
        abortSignal: AbortSignal;
        cleanupFunctions: Cleanup[];
        customGetUsername?: (packet: any, client: Client) => MaybePromise<string>;
    }
    type ServerModule = (server: Server, options: Options) => MaybePromise<void | Cleanup>;
}
export * as Behavior from './lib/behavior';
export * as Command from './lib/command';
export { default as generations } from './lib/generations';
export * as experience from './lib/experience';
export * as UserError from './lib/user_error';
export { default as portal_detector } from './lib/portal_detector';
