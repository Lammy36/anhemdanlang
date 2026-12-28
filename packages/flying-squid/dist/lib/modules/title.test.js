"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const title_1 = require("./title");
const players_1 = require("./players");
const createHarness = (version) => {
    const writes = [];
    const serv = {
        _createNetworkEncodedChatComponent: (value) => JSON.stringify(typeof value === 'string' ? { text: value } : value)
    };
    const player = {
        _client: {
            write: (name, params) => writes.push({ name, params })
        }
    };
    (0, title_1.server)(serv, { version });
    return { serv, player, writes };
};
(0, vitest_1.test)('sendTitle writes JSON components using the 1.17+ title packets', () => {
    const { serv, player, writes } = createHarness('1.20.4');
    serv.sendTitle(player, { text: 'Hello', color: 'gold' });
    (0, vitest_1.expect)(writes).toEqual([
        {
            name: 'set_title_text',
            params: { text: '{"text":"Hello","color":"gold"}' }
        },
        {
            name: 'set_title_time',
            params: { fadeIn: 10, stay: 70, fadeOut: 20 }
        }
    ]);
});
(0, vitest_1.test)('sendActionBar writes JSON components using legacy title packets', () => {
    const { serv, player, writes } = createHarness('1.16.5');
    serv.sendActionBar(player, { text: 'Ready', color: 'green' });
    (0, vitest_1.expect)(writes).toEqual([
        {
            name: 'title',
            params: {
                action: 2,
                text: '{"text":"Ready","color":"green"}'
            }
        }
    ]);
});
(0, vitest_1.test)('sendTitleText writes text without resetting title times', () => {
    const { serv, player, writes } = createHarness('1.20.4');
    serv.sendTitleText(player, { text: 'Hello', color: 'gold' });
    (0, vitest_1.expect)(writes).toEqual([
        {
            name: 'set_title_text',
            params: { text: '{"text":"Hello","color":"gold"}' }
        }
    ]);
});
(0, vitest_1.test)('title command preserves timings when sending title text', () => {
    const writes = [];
    const commands = {};
    const player = {
        type: 'player',
        _client: {
            write: (name, params) => writes.push({ name, params })
        }
    };
    const serv = {
        mcData: {},
        commands: {
            add: command => { commands[command.base] = command; }
        },
        selectorString: () => [player],
        _createNetworkEncodedChatComponent: (value) => JSON.stringify(typeof value === 'string' ? { text: value } : value)
    };
    (0, title_1.server)(serv, { version: '1.20.4' });
    (0, players_1.server)(serv, { version: '1.20.4' });
    const titleCommand = commands.title;
    titleCommand.action(titleCommand.parse('@a times 1 2 3'), {});
    titleCommand.action(titleCommand.parse('@a title {"text":"Hello"}'), {});
    (0, vitest_1.expect)(writes).toEqual([
        {
            name: 'set_title_time',
            params: { fadeIn: 1, stay: 2, fadeOut: 3 }
        },
        {
            name: 'set_title_text',
            params: { text: '{"text":"Hello"}' }
        }
    ]);
});
(0, vitest_1.test)('title command rejects extra arguments for clear and reset', () => {
    const commands = {};
    const serv = {
        mcData: {},
        commands: {
            add: command => { commands[command.base] = command; }
        },
        selectorString: () => [{ type: 'player', _client: { write: () => { } } }]
    };
    (0, title_1.server)(serv, { version: '1.20.4' });
    (0, players_1.server)(serv, { version: '1.20.4' });
    (0, vitest_1.expect)(() => commands.title.action(commands.title.parse('@a clear extra'), {})).toThrow('Clear does not accept extra arguments');
    (0, vitest_1.expect)(() => commands.title.action(commands.title.parse('@a reset extra'), {})).toThrow('Reset does not accept extra arguments');
});
