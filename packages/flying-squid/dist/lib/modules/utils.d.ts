import { TimerManager } from '../utils/timerManager';
export declare const server: (serv: Server) => void;
declare global {
    interface Server {
        setInterval(callback: () => void, ms: number): NodeJS.Timeout;
        setTimeout(callback: () => void, ms: number): NodeJS.Timeout;
        clearInterval(interval: NodeJS.Timeout): void;
        clearTimeout(timeout: NodeJS.Timeout): void;
        timerManager: TimerManager;
    }
}
