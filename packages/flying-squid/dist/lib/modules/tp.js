"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const vec3_1 = require("vec3");
const user_error_1 = __importDefault(require("../user_error"));
const server = (serv) => {
    serv.commands.add({
        base: 'teleport',
        aliases: ['/tp'],
        info: 'to teleport a player',
        usage: '/teleport [target player] <destination player or x> [y] [z]',
        tab: ['playerOrX', 'tpArg1', 'tpArg2', 'blockZ'],
        op: true,
        parse(str) {
            return str.match(/^(((.* )?~?-?\d* ~?-?\d* ~?-?\d*)|(.+ .+))$/) ? str.split(' ') : false;
        },
        action(args, ctx) {
            // todo use position of command block
            const selectorString = ctx.player ? ctx.player.selectorString : serv.selectorString;
            if (args.length === 2) {
                const entitiesFrom = selectorString(args[0]);
                const entityTo = selectorString(args[1])[0];
                if (!entityTo)
                    throw new user_error_1.default('Invalid target');
                entitiesFrom.forEach(e => e.teleport(entityTo.position));
            }
            else if (args.length === 3 || args.length === 4) {
                if (args.length === 3 && !ctx.player)
                    throw new user_error_1.default('Only player can execute command with 3 arguments');
                const entitiesFrom = args.length === 3 ? [ctx.player] : selectorString(args[0]);
                const posArgs = args.length === 3 ? args : args.slice(1);
                // Vanilla command coordinates: relative `~` is exact, absolute integer x/z are block centers
                // (floor(x) + 0.5), while y is used as-is. Fractional absolute coordinates are exact.
                const parseAxis = (raw, base, centerInteger) => {
                    if (raw.startsWith('~')) {
                        const rest = raw.slice(1);
                        return base + (rest === '' ? 0 : parseFloat(rest));
                    }
                    const value = parseFloat(raw);
                    if (!Number.isFinite(value))
                        throw new user_error_1.default('Invalid position');
                    if (centerInteger && raw.indexOf('.') === -1)
                        return Math.floor(value) + 0.5;
                    return value;
                };
                for (const e of entitiesFrom) {
                    const x = parseAxis(posArgs[0], e.position.x, true);
                    const y = parseAxis(posArgs[1], e.position.y, false);
                    const z = parseAxis(posArgs[2], e.position.z, true);
                    if (Math.abs(x) > 29_999_999 || Math.abs(y) > 4096 || Math.abs(z) > 29_999_999) {
                        // Vanilla Minecraft limits
                        throw new user_error_1.default('Invalid position');
                    }
                    e.teleport(new vec3_1.Vec3(x, y, z));
                }
            }
        }
    });
};
exports.server = server;
