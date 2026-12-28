"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const user_error_1 = __importDefault(require("../user_error"));
const players_1 = require("./players");
(0, vitest_1.test)('parseTitleMessage accepts vanilla JSON text components', () => {
    (0, vitest_1.expect)((0, players_1.parseTitleMessage)('{"text":"Hello","color":"gold"}')).toEqual({
        text: 'Hello',
        color: 'gold'
    });
});
(0, vitest_1.test)('parseTitleMessage preserves plain text messages', () => {
    (0, vitest_1.expect)((0, players_1.parseTitleMessage)('Hello world')).toEqual('Hello world');
});
(0, vitest_1.test)('parseTitleMessage rejects invalid JSON components', () => {
    (0, vitest_1.expect)(() => (0, players_1.parseTitleMessage)('{"text":')).toThrow(user_error_1.default);
});
(0, vitest_1.test)('parseTitleTimes validates three non-negative numbers', () => {
    (0, vitest_1.expect)((0, players_1.parseTitleTimes)('10 70 20')).toEqual({
        fadeIn: 10,
        stay: 70,
        fadeOut: 20
    });
    (0, vitest_1.expect)(() => (0, players_1.parseTitleTimes)('10 70')).toThrow(user_error_1.default);
    (0, vitest_1.expect)(() => (0, players_1.parseTitleTimes)('-1 70 20')).toThrow(user_error_1.default);
    (0, vitest_1.expect)(() => (0, players_1.parseTitleTimes)('1x 70 20')).toThrow(user_error_1.default);
});
