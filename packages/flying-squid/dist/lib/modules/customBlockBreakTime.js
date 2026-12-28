"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
// related to custom channels, everything starts with 'custom'
const CHANNEL_NAME = 'minecraft-web-client:block-interactions-customization';
const server = (serv) => {
    serv.customPlayersBreakTime ??= {};
    serv.customSetPlayerBreakTime = (uuid, config) => {
        serv.customPlayersBreakTime[uuid] = {
            ...serv.customPlayersBreakTime[uuid],
            ...config
        };
        // Send update to the player if they're online
        const player = serv.uuidToPlayer[uuid];
        if (player) {
            player.sendBreakTimeConfig();
        }
    };
    serv.customRemovePlayerBreakTime = (uuid) => {
        delete serv.customPlayersBreakTime[uuid];
        // Send empty config to the player if they're online
        const player = serv.uuidToPlayer[uuid];
        if (player) {
            player.sendBreakTimeConfig();
        }
    };
};
exports.server = server;
const player = async (player, serv) => {
    player.customGetBreakTime = (block) => {
        const config = serv.customPlayersBreakTime[player.uuid];
        if (!config)
            return undefined;
        const heldItemName = player.inventory.slots[36 + player.heldItemSlot]?.name;
        if (config.toolNames.length > 0 && !config.toolNames.includes(heldItemName ?? '')) {
            return undefined;
        }
        return config.blocks?.[block.stateId] ?? config.blocks?.['*'];
    };
    // Register the channel
    player._client.registerChannel(CHANNEL_NAME, ['container', [
            {
                name: 'newConfiguration',
                type: ['pstring', { countType: 'i16' }]
            }
        ]]);
    // Send initial configuration if it exists
    player.on('login', () => {
        player.sendBreakTimeConfig();
    });
    player.sendBreakTimeConfig = () => {
        if (!serv.customPlayersBreakTime[player.uuid])
            return;
        const config = serv.customPlayersBreakTime[player.uuid];
        const data = {
            customBreakTime: config?.blocks ?? {},
            customBreakTimeToolAllowance: config?.toolNames ?? [],
            ...config?.rawConfig
        };
        player._client.writeChannel(CHANNEL_NAME, {
            newConfiguration: JSON.stringify(data)
        });
    };
};
exports.player = player;
