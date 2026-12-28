"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.minigame = void 0;
const vec3_1 = require("vec3");
const minigame = (server) => {
    server.spawnPoint = new vec3_1.Vec3(1, 1, 0);
    server.on('newPlayer', (player) => {
        // if player's inventory is empty give a TNT
        if (player.inventory.slots.length === 0) {
            server.handleCommand(`give ${player.name} tnt 1`);
        }
    });
};
exports.minigame = minigame;
