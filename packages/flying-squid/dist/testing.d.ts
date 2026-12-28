import './lib/noConsole';
import { Vec3 } from 'vec3';
import { type FullPlayer, type FullServer, type InputOptions } from './index';
/** A player as the server sees it. What a real client would send is sent with the methods, what it would receive is in `received`. */
export declare class TestClient {
    serv: FullServer;
    received: Array<{
        name: string;
        params: any;
    }>;
    private sequence;
    player: FullPlayer;
    constructor(serv: FullServer, username: string);
    /** A packet of the client. Resolves when the server has handled it, unless it waits for time or files. */
    send(name: string, params?: any): Promise<void>;
    /** the newest packet of this name the server sent */
    last(name: string): any;
    /** walks there at once and tells the server, like a client does */
    move(position: Vec3, onGround?: boolean): Promise<void>;
    /** a client answers every teleport, the server ignores where it moves until then */
    confirmTeleport(): Promise<void>;
    /** right click on a side of a block: opens it, or places what is in the hand */
    clickBlock(position: Vec3, face?: number, cursor?: Vec3): Promise<void>;
    /** right click with the item in the hand */
    useItem(): Promise<void>;
    /** breaks a block, without waiting as long as it takes */
    dig(position: Vec3, face?: number): Promise<void>;
    /** a click in the open window, or in the inventory. mode 0 = click, 1 = with shift, 2 = number key, 4 = drop, 5 = drag, 6 = double click */
    clickSlot(slot: number, mouseButton?: number, mode?: number): Promise<void>;
    /** a button of the open window: a recipe of the stonecutter, an enchantment */
    clickButton(button: number): Promise<void>;
    closeWindow(): Promise<void>;
    leave(): Promise<void>;
    private windowId;
}
export interface TestServer extends FullServer {
    /** A player who has joined and stands at the spawn point. `client.player` is the player of the server. */
    join(username?: string): Promise<TestClient>;
    /** Saves (with a `worldFolder`) and stops. */
    stop(): Promise<void>;
    /** Errors the server has reported. `stop` throws the first one, empty the list if they are expected. */
    errors: Error[];
}
/**
 * A complete server in this process for tests: no network, a flat world, and time that only passes with `runTicks` (`Date.now()` too, timers do not).
 *
 * ```ts
 * const serv = await createTestServer({ version: '1.21.4' })
 * const { player, clickBlock } = await serv.join()
 * await serv.runTicks(200)
 * await serv.stop()
 * ```
 */
export declare function createTestServer(options: InputOptions, prepare?: (serv: FullServer) => void): Promise<TestServer>;
