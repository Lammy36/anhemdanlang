"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const once_1 = __importDefault(require("@tootallnate/once"));
const server = function (serv) {
    serv.quit = async (reason = 'Server closed') => {
        serv.cleanupFunctions.forEach(fn => {
            try {
                fn?.();
            }
            catch (err) {
                serv.err('[quit] Error in cleanup function: ' + err);
            }
        });
        // listen first: a connection without a network ends at once
        await Promise.all([...serv.players].map((player) => {
            const disconnected = (0, once_1.default)(player, 'disconnected');
            player.kick(reason);
            return disconnected;
        }));
        const closed = (0, once_1.default)(serv._server, 'close');
        serv._server.close();
        await closed;
    };
};
exports.server = server;
const player = function (player, serv, { worldFolder }) {
    player.despawnEntities = entities => player._client.write('entity_destroy', {
        entityIds: entities.map(e => e.id)
    });
    player._client.on('end', async (endReason) => {
        if (!player.disconnected) {
            player._unloadAllChunks?.();
            if (player.username) {
                serv.broadcast(serv.color.yellow + player.username + ' left the game.');
                player.bridge.player_info({
                    action: {
                        remove_player: true,
                    },
                    data: [{
                            uuid: player.uuid
                        }]
                });
                player.nearbyPlayers().forEach(otherPlayer => otherPlayer.despawnEntities([player]));
                player.emit('disconnected', endReason);
            }
            delete serv.entities[player.id];
            const index = serv.players.indexOf(player);
            if (index > -1) {
                serv.players.splice(index, 1);
            }
            delete serv.uuidToPlayer[player.uuid];
            player.disconnected = true;
        }
        player.save?.();
    });
};
exports.player = player;
