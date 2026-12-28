"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const events_1 = require("events");
const minecraft_data_1 = __importDefault(require("minecraft-data"));
const command_1 = __importDefault(require("../command"));
const tabComplete_1 = require("./tabComplete");
const VERSION = '1.20.1';
function setup({ op = true } = {}) {
    const commands = new command_1.default({});
    commands.add({ base: 'setblock', info: '', usage: '', op: true, tab: ['blockX', 'blockY', 'blockZ', 'block', 'setblockMode'], action: () => { } });
    commands.add({ base: 'teleport', aliases: ['/tp'], info: '', usage: '', op: true, tab: ['playerOrX', 'tpArg1', 'tpArg2', 'blockZ'], action: () => { } });
    commands.add({ base: 'mv', info: '', usage: '', op: true, tab: ['mvAction', 'mvTarget', 'mvEnvironment'], action: () => { } });
    commands.add({ base: 'version', info: '', usage: '', tab: [], action: () => { } });
    commands.add({ base: 'gamemode', aliases: ['/gm'], info: '', usage: '', op: true, tab: ['gamemode', 'player'], action: () => { } });
    const client = new events_1.EventEmitter();
    const written = [];
    client.write = (name, data) => written.push({ name, data });
    const player = { username: 'Steve', op, _client: client };
    const serv = {
        commands,
        mcData: (0, minecraft_data_1.default)(VERSION),
        players: [player],
        worlds: { overworld: {}, nether: {}, flat: {} },
        gamerules: {},
        supportFeature: (f) => f === 'tabCompleteHasAToolTip'
    };
    (0, tabComplete_1.server)(serv);
    (0, tabComplete_1.player)(player, serv);
    const complete = (text, lookedAtBlock = null) => {
        written.length = 0;
        client.emit('tab_complete', { text, lookedAtBlock });
        (0, vitest_1.expect)(written, `one answer for "${text}"`).toHaveLength(1);
        return written[0].data.matches.map((m) => m.match ?? m);
    };
    return { complete };
}
(0, vitest_1.test)('command names include aliases and hide op commands from non ops', () => {
    const { complete } = setup();
    (0, vitest_1.expect)(complete('/t')).toEqual(vitest_1.expect.arrayContaining(['/teleport', '/tp']));
    (0, vitest_1.expect)(complete('/g')).toEqual(vitest_1.expect.arrayContaining(['/gamemode', '/gm']));
    (0, vitest_1.expect)(setup({ op: false }).complete('/')).toEqual(['/version']);
});
(0, vitest_1.test)('every argument gets an answer, even with nothing to suggest (no client timeout)', () => {
    const { complete } = setup();
    (0, vitest_1.expect)(complete('/version ')).toEqual([]);
    (0, vitest_1.expect)(complete('/setblock 1 2 3 stone replace extra ')).toEqual([]);
    (0, vitest_1.expect)(complete('/nosuchcommand ')).toEqual([]);
});
(0, vitest_1.test)('setblock: coordinates, block names, block states, mode', () => {
    const { complete } = setup();
    (0, vitest_1.expect)(complete('/setblock ', { x: 5, y: 64, z: -3 })).toEqual(['5', '~']);
    (0, vitest_1.expect)(complete('/setblock 5 ', { x: 5, y: 64, z: -3 })).toEqual(['64', '~']);
    (0, vitest_1.expect)(complete('/setblock 5 64 -3 lad')).toEqual(['ladder']);
    (0, vitest_1.expect)(complete('/setblock 5 64 -3 ladder[')).toEqual(['ladder[facing=', 'ladder[waterlogged=']);
    (0, vitest_1.expect)(complete('/setblock 5 64 -3 ladder[facing=w')).toEqual(['ladder[facing=west,', 'ladder[facing=west]']);
    (0, vitest_1.expect)(complete('/setblock 5 64 -3 ladder[facing=west] ')).toEqual(['replace', 'keep', 'destroy']);
});
(0, vitest_1.test)('aliases complete like their command (/tp, /gm)', () => {
    const { complete } = setup();
    (0, vitest_1.expect)(complete('/tp ')).toEqual(['Steve', '~']);
    (0, vitest_1.expect)(complete('/tp Steve ')).toEqual(['Steve', '~']);
    (0, vitest_1.expect)(complete('/tp 1 ')).toEqual(['~']);
    (0, vitest_1.expect)(complete('/gm ')).toEqual(['survival', 'creative', 'adventure', 'spectator']);
    (0, vitest_1.expect)(complete('/gm creative ')).toEqual(['Steve']);
});
(0, vitest_1.test)('/mv: action, then worlds or environments', () => {
    const { complete } = setup();
    (0, vitest_1.expect)(complete('/mv ')).toEqual(['create', 'list', 'info', 'who', 'tp', 'remove']);
    (0, vitest_1.expect)(complete('/mv tp ')).toEqual(['overworld', 'nether', 'flat']);
    (0, vitest_1.expect)(complete('/mv create ')).toEqual([]);
    (0, vitest_1.expect)(complete('/mv create skyblock ')).toEqual(['normal', 'nether', 'end']);
});
