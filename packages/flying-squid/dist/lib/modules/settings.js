"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const vec3_1 = require("vec3");
const spawnSearch_1 = require("../spawnSearch");
function randomInt(low, high, serv) {
    return serv?.randInt ? serv.randInt(low, high - 1) : Math.floor(Math.random() * (high - low) + low);
}
const server = function (serv, settings) {
    serv.gameMode = settings.gameMode ?? 1;
    serv.hardcore = Boolean(settings.hardcore);
    // Vanilla hardcore worlds are locked to Hard difficulty.
    serv.difficulty = serv.hardcore ? 3 : (settings.difficulty ?? 1);
    const mcData = serv.mcData;
    // todo make logic general
    const waterBlocks = new Set([mcData.blocksByName.water.id]);
    if (mcData.blocksByName.flowing_water !== undefined) {
        waterBlocks.add(mcData.blocksByName.flowing_water.id);
    }
    const surfaceSpawns = new WeakMap();
    /** old search (fallback when no column in 11 x 11 chunks has a dry top): from y 81 down to the ground, then +x out of water */
    async function findSpawnZone(world, initialPoint) {
        let point = initialPoint;
        while ((await (world.getBlockStateId(point))) === 0 && point.y > 0) {
            point = point.offset(0, -1, 0);
        }
        let i = 0;
        const LIMIT = 600;
        while (true) {
            i++;
            const p = await world.getBlockType(point);
            if (!waterBlocks.has(p) || i > LIMIT) {
                break;
            }
            point = point.offset(1, 0, 0);
        }
        // i guess infinite loop is not possible here
        while ((await world.getBlockStateId(point)) !== 0) {
            point = point.offset(0, 1, 0);
        }
        return point;
    }
    serv.getSpawnPoint = async (world) => {
        if (serv.spawnPoint)
            return serv.spawnPoint;
        // For empty worlds, always spawn at the stone block
        if (world.generatorName === 'empty') {
            serv.spawnPoint = new vec3_1.Vec3(0.5, 65, 0.5);
            return serv.spawnPoint;
        }
        // like vanilla: the spawn chunk from the climate (noise worlds), then the first dry surface column in and around it. Found once per world.
        let found = surfaceSpawns.get(world);
        if (!found) {
            found = (async () => {
                const origin = (await world.spawnPosition?.()) ?? { x: randomInt(0, 30, serv), z: randomInt(0, 30, serv) };
                const minY = world['min_y'] ?? 0;
                const maxY = minY + (world['height'] ?? 256);
                return (0, spawnSearch_1.findSurfaceSpawn)(async (cx, cz) => world.getColumn(cx, cz), origin, minY, maxY);
            })();
            surfaceSpawns.set(world, found);
        }
        const surface = await found;
        if (surface) {
            serv.spawnPoint = surface.clone().offset(0.5, 0, 0.5);
            return serv.spawnPoint;
        }
        const zone = await findSpawnZone(world, new vec3_1.Vec3(randomInt(0, 30, serv), 81, randomInt(0, 30, serv)));
        serv.spawnPoint = zone.offset(0.5, 0, 0.5);
        return serv.spawnPoint;
    };
};
exports.server = server;
const player = function (player, serv) {
    player.gameMode = serv.gameMode;
    player.prevGameMode = player.gameMode;
    player.findSpawnPoint = async () => {
        player.spawnPoint ??= await serv.getSpawnPoint(player.world);
    };
    player._client.on('settings', ({ viewDistance }) => {
        player.view = viewDistance;
        player.sendRestMap();
    });
};
exports.player = player;
