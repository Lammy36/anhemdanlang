"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const vec3_1 = require("vec3");
const minecraft_data_1 = __importDefault(require("minecraft-data"));
const command_1 = __importDefault(require("../command"));
const blocks_1 = require("./blocks");
const VERSION = '1.20.1';
const mc = (0, minecraft_data_1.default)(VERSION);
/** the block commands on a fake server: an in-memory overworld, a player at 0 64 0 */
function setup() {
    const blocks = new Map();
    const key = (p) => `${p.x},${p.y},${p.z}`;
    const world = {
        getBlockStateId: async (p) => blocks.get(key(p)) ?? 0,
        setBlockStateId: async (p, s) => { blocks.set(key(p), s); }
    };
    const drops = [];
    const commands = new command_1.default({});
    const serv = {
        commands,
        overworld: world,
        supportFeature: (f) => f === 'theFlattening',
        posFromString: (str, pos) => {
            if (str.indexOf('~') === -1)
                return parseFloat(str);
            if (str === '~')
                return pos;
            return parseFloat(str.slice(1)) + pos;
        },
        setBlock: async (w, p, s) => w.setBlockStateId(p, s),
        dropItem: (_w, _p, name) => { drops.push(name); }
    };
    (0, blocks_1.server)(serv, { version: VERSION });
    const player = { world, position: new vec3_1.Vec3(0.5, 64, 0.5), op: true };
    const run = async (cmd) => commands.use(cmd, { player });
    const at = (x, y, z) => blocks.get(`${x},${y},${z}`) ?? 0;
    const state = (name, props = {}) => {
        const block = mc.blocksByName[name];
        const PrismarineBlock = require('prismarine-block')(VERSION);
        return Object.keys(props).length ? PrismarineBlock.fromProperties(block.id, props, 0).stateId : block.defaultState;
    };
    return { run, at, state, drops, blocks };
}
(0, vitest_1.test)('/setblock takes block states, relative coordinates and the minecraft: prefix', async () => {
    const { run, at, state } = setup();
    await run('setblock 1 2 3 ladder[facing=west]');
    (0, vitest_1.expect)(at(1, 2, 3)).toBe(state('ladder', { facing: 'west', waterlogged: false }));
    await run('setblock ~1 ~ ~-2 minecraft:redstone_wire[power=15,east=side]');
    (0, vitest_1.expect)(at(1, 64, -2)).toBe(state('redstone_wire', { power: 15, east: 'side', north: 'none', south: 'none', west: 'none' }));
    await run('setblock 0 0 0 furnace[ lit = true , facing = south ]');
    (0, vitest_1.expect)(at(0, 0, 0)).toBe(state('furnace', { lit: true, facing: 'south' }));
});
(0, vitest_1.test)('/setblock keep, destroy, and errors that say what is wrong', async () => {
    const { run, at, state, drops } = setup();
    await run('setblock 1 2 3 stone');
    (0, vitest_1.expect)(await run('setblock 1 2 3 dirt keep')).toEqual({ success: 'Could not set the block' });
    (0, vitest_1.expect)(at(1, 2, 3)).toBe(state('stone'));
    await run('setblock 1 2 3 dirt destroy');
    (0, vitest_1.expect)(at(1, 2, 3)).toBe(state('dirt'));
    (0, vitest_1.expect)(drops).toEqual(['stone']);
    await (0, vitest_1.expect)(run('setblock 1 2 3 ladder[facing=up]')).rejects.toThrow(/allowed: north, south, west, east/);
    await (0, vitest_1.expect)(run('setblock 1 2 3 nope')).rejects.toThrow(/Unknown block "nope"/);
    await (0, vitest_1.expect)(run('setblock 1 2 3 stone sideways')).rejects.toThrow(/Unknown mode/);
    (0, vitest_1.expect)(await run('setblock 1 2')).toMatch(/^Usage: \/setblock/);
});
(0, vitest_1.test)('/fill places the block (not air), hollow / outline / replace filter, volume limit', async () => {
    const { run, at, state } = setup();
    (0, vitest_1.expect)(await run('fill 0 0 0 2 2 2 glass')).toEqual({ success: 'Successfully filled 27 block(s)' });
    (0, vitest_1.expect)(at(1, 1, 1)).toBe(state('glass'));
    await run('fill 0 0 0 2 2 2 stone hollow');
    (0, vitest_1.expect)(at(0, 0, 0)).toBe(state('stone'));
    (0, vitest_1.expect)(at(1, 1, 1)).toBe(0);
    await run('fill 0 0 0 2 2 2 oak_log[axis=x] replace stone');
    (0, vitest_1.expect)(at(2, 2, 2)).toBe(state('oak_log', { axis: 'x' }));
    (0, vitest_1.expect)(at(1, 1, 1)).toBe(0); // air was not stone, the filter skipped it
    await run('fill 5 0 0 7 2 2 dirt outline');
    (0, vitest_1.expect)(at(6, 1, 1)).toBe(0);
    (0, vitest_1.expect)(at(5, 1, 1)).toBe(state('dirt'));
    await (0, vitest_1.expect)(run('fill 0 0 0 100 100 100 stone')).rejects.toThrow(/Too many blocks/);
});
(0, vitest_1.test)('/testforblock compares the block and the written properties', async () => {
    const { run } = setup();
    await run('setblock 1 2 3 ladder[facing=west]');
    (0, vitest_1.expect)(await run('testforblock 1 2 3 ladder')).toEqual({ success: 'Successfully found the block' });
    (0, vitest_1.expect)(await run('testforblock 1 2 3 ladder[facing=west]')).toEqual({ success: 'Successfully found the block' });
    await (0, vitest_1.expect)(run('testforblock 1 2 3 ladder[facing=east]')).rejects.toThrow(/is not ladder\[facing=east\]/);
});
