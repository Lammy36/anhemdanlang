"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const timerManager_1 = require("../utils/timerManager");
const initServerTimers = (serv) => {
    // Initialize timer manager
    serv.timerManager = new timerManager_1.TimerManager();
    serv.cleanupFunctions.push(() => serv.timerManager.cleanup());
    // Add convenience methods to server
    serv.setInterval = (callback, ms) => {
        return serv.timerManager.setInterval(callback, ms);
    };
    serv.setTimeout = (callback, ms) => {
        return serv.timerManager.setTimeout(callback, ms);
    };
    serv.clearInterval = (interval) => {
        serv.timerManager.clearInterval(interval);
    };
    serv.clearTimeout = (timeout) => {
        serv.timerManager.clearTimeout(timeout);
    };
};
const server = (serv) => {
    initServerTimers(serv);
};
exports.server = server;
