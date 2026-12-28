"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = void 0;
const player = function (player) {
    player._client.on('arm_animation', () => {
        player.behavior('armSwing', {}, () => {
            player._writeOthersNearby('animation', {
                entityId: player.id,
                animation: 0
            });
        });
    });
    player._client.on('entity_action', ({ actionId }) => {
        if (actionId === 3) {
            player.setAndUpdateMetadata([{ key: 0, type: 0, value: 0x08 }]);
        }
        else if (actionId === 4) {
            player.setAndUpdateMetadata([{ key: 0, type: 0, value: 0x00 }]);
        }
        else if (actionId === 0) {
            player.setAndUpdateMetadata([{ key: 0, type: 0, value: 0x02 }]);
            player.crouching = true;
        }
        else if (actionId === 1) {
            player.setAndUpdateMetadata([{ key: 0, type: 0, value: 0x00 }]);
            player.crouching = false;
        }
    });
};
exports.player = player;
