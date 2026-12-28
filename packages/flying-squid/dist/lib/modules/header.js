"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = void 0;
const player = function (player, serv, settings) {
    player.playerlistUpdateText = function (header, footer) {
        player._client.write('playerlist_header', {
            header: serv._createChatComponent(header).toNetworkFormat(),
            footer: serv._createChatComponent(footer).toNetworkFormat()
        });
    };
    if (settings['player-list-text']) {
        const header = settings['player-list-text'].header || '';
        const footer = settings['player-list-text'].footer || '';
        player.playerlistUpdateText(header, footer);
    }
};
exports.player = player;
