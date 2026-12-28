/**
 * Utility class to manage intervals and timeouts that can be cleaned up together
 */
export declare class TimerManager {
    private intervals;
    private timeouts;
    /**
     * Creates an interval that will be automatically cleared when cleanup is called
     */
    setInterval(callback: () => void, ms: number): NodeJS.Timeout;
    /**
     * Creates a timeout that will be automatically cleared when cleanup is called
     */
    setTimeout(callback: () => void, ms: number): NodeJS.Timeout;
    /**
     * Clears a specific interval
     */
    clearInterval(interval: NodeJS.Timeout): void;
    /**
     * Clears a specific timeout
     */
    clearTimeout(timeout: NodeJS.Timeout): void;
    /**
     * Cleans up all intervals and timeouts
     */
    cleanup(): void;
}
