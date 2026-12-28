"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TimerManager = void 0;
/**
 * Utility class to manage intervals and timeouts that can be cleaned up together
 */
class TimerManager {
    intervals = new Set();
    timeouts = new Set();
    /**
     * Creates an interval that will be automatically cleared when cleanup is called
     */
    setInterval(callback, ms) {
        const interval = setInterval(callback, ms);
        this.intervals.add(interval);
        return interval;
    }
    /**
     * Creates a timeout that will be automatically cleared when cleanup is called
     */
    setTimeout(callback, ms) {
        const timeout = setTimeout(callback, ms);
        this.timeouts.add(timeout);
        return timeout;
    }
    /**
     * Clears a specific interval
     */
    clearInterval(interval) {
        clearInterval(interval);
        this.intervals.delete(interval);
    }
    /**
     * Clears a specific timeout
     */
    clearTimeout(timeout) {
        clearTimeout(timeout);
        this.timeouts.delete(timeout);
    }
    /**
     * Cleans up all intervals and timeouts
     */
    cleanup() {
        this.intervals.forEach(interval => clearInterval(interval));
        this.timeouts.forEach(timeout => clearTimeout(timeout));
        this.intervals.clear();
        this.timeouts.clear();
    }
}
exports.TimerManager = TimerManager;
