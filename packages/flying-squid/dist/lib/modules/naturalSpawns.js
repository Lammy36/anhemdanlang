"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const vec3_1 = require("vec3");
const entityPhysics_1 = require("../entityPhysics");
/**
 * Vanilla-style natural hostile spawning (1.21.4 rules, practical approximation).
 *
 * Every second each survival player gets a handful of spawn attempts in the loaded chunks around
 * them (24..96 blocks away, never in view-close space). A candidate needs a solid, non-liquid
 * ground block, two free blocks of space, a dark enough spot (night on the surface, or any
 * unlit cave / roofed area) and no nearby light source. The hostile mob cap is 70 per world.
 * All randomness comes from the seeded server RNG and all timing from the fixed 20 TPS clock.
 */
const HOSTILE_WEIGHTS = [
    ['zombie', 95],
    ['skeleton', 100],
    ['creeper', 100],
    ['spider', 100],
    ['enderman', 10],
    ['witch', 5]
];
const HOSTILE_NAMES = new Set(HOSTILE_WEIGHTS.map(([name]) => name));
const INVALID_GROUND = new Set([
    'air', 'cave_air', 'void_air', 'water', 'flowing_water', 'lava', 'flowing_lava',
    'fire', 'soul_fire', 'barrier', 'structure_void', 'light', 'moving_piston'
]);
const isPassable = (block) => !block || block.boundingBox !== 'block';
const server = function (serv) {
    const mcData = serv.mcData;
    const flat = serv.supportFeature('theFlattening');
    const stateOf = (name) => {
        const b = mcData.blocksByName[name];
        if (!b)
            return 0;
        return flat ? b.minStateId : b.id << 4;
    };
    const blockInfo = (stateId) => mcData.blocksByStateId?.[stateId] ?? null;
    const worldInfo = (world) => {
        const minY = world['min_y'] ?? 0;
        const height = world['height'] ?? 256;
        return { minY, maxY: minY + height - 1 };
    };
    const blockAt = (world, x, y, z) => {
        try {
            return world.sync.getBlock(new vec3_1.Vec3(x, y, z));
        }
        catch {
            return null;
        }
    };
    const isNight = (world) => {
        if (world?.environment === 'nether')
            return true;
        if (world?.environment === 'end')
            return false;
        const t = ((serv.worldTime?.(world) ?? serv.time ?? 0) % 24000 + 24000) % 24000;
        return t >= 13000 && t <= 23000;
    };
    const isSkyExposed = (world, x, y, z, maxY) => {
        for (let yy = y + 1; yy <= maxY; yy++) {
            const block = blockAt(world, x, yy, z);
            if (!block)
                return true;
            if (block.boundingBox === 'block')
                return false;
        }
        return true;
    };
    const blockLightAt = (world, x, y, z) => {
        let light = 0;
        for (let dx = -6; dx <= 6; dx++) {
            for (let dy = -6; dy <= 6; dy++) {
                for (let dz = -6; dz <= 6; dz++) {
                    const dist = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
                    if (dist > 6)
                        continue;
                    const block = blockAt(world, x + dx, y + dy, z + dz);
                    const emit = block?.emitLight ?? 0;
                    if (emit > 0)
                        light = Math.max(light, emit - dist);
                }
            }
        }
        return Math.max(0, light);
    };
    const spotFree = (world, p, size) => (0, entityPhysics_1.collisionBoxes)(world, [p.x - size.x / 2 + 1e-3, p.y + 1e-3, p.z - size.z / 2 + 1e-3, p.x + size.x / 2 - 1e-3, p.y + size.y - 1e-3, p.z + size.z / 2 - 1e-3]).length === 0;
    const pickHostile = () => {
        const total = HOSTILE_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);
        let roll = (serv.randFloat?.() ?? Math.random()) * total;
        for (const [name, weight] of HOSTILE_WEIGHTS) {
            roll -= weight;
            if (roll <= 0)
                return name;
        }
        return 'zombie';
    };
    const hostileCount = (world, centre) => {
        let count = 0;
        for (const e of Object.values(serv.entities)) {
            if (!e || e.type !== 'mob' || e.dead || e.world !== world || !HOSTILE_NAMES.has(e.name))
                continue;
            if (e.position.distanceTo(centre) <= 128)
                count++;
        }
        return count;
    };
    const findSurfaceY = (world, x, z, minY, maxY) => {
        for (let y = maxY - 2; y >= minY; y--) {
            const block = blockAt(world, x, y, z);
            if (!block)
                return undefined;
            if (block.boundingBox !== 'block' || INVALID_GROUND.has(block.name))
                continue;
            const above1 = blockAt(world, x, y + 1, z);
            const above2 = blockAt(world, x, y + 2, z);
            if (isPassable(above1) && isPassable(above2))
                return y + 1;
        }
        return undefined;
    };
    const trySpawnAt = (world, player, x, y, z, maxY) => {
        const ground = blockAt(world, x, y - 1, z);
        if (!ground || ground.boundingBox !== 'block' || INVALID_GROUND.has(ground.name))
            return false;
        const name = pickHostile();
        const typeId = serv.entityTypeId(name, 'mob');
        if (typeId === undefined)
            return false;
        const info = mcData.entitiesArray?.find(e => e.id === typeId);
        const size = new vec3_1.Vec3(info?.width ?? 0.6, info?.height ?? 1.8, info?.width ?? 0.6);
        const p = new vec3_1.Vec3(x + 0.5, y, z + 0.5);
        if (!spotFree(world, p, size))
            return false;
        const exposed = isSkyExposed(world, x, y, z, maxY);
        const sky = exposed ? (isNight(world) ? 4 : 15) : 0;
        const blockLight = blockLightAt(world, x, y, z);
        if (Math.max(sky, blockLight) > 7)
            return false;
        try {
            const mob = serv.spawnMob(typeId, world, p, { yaw: (serv.randFloat?.() ?? Math.random()) * 360 });
            mob.naturallySpawned = true;
            return true;
        }
        catch {
            return false;
        }
    };
    const trySpawnForPlayer = (player) => {
        const world = player.world;
        if (!world)
            return;
        const { minY, maxY } = worldInfo(world);
        const px = Math.floor(player.position.x);
        const pz = Math.floor(player.position.z);
        for (let attempt = 0; attempt < 6; attempt++) {
            const angle = (serv.randFloat?.() ?? Math.random()) * Math.PI * 2;
            const dist = 24 + (serv.randFloat?.() ?? Math.random()) * 72;
            const x = Math.floor(px + Math.cos(angle) * dist);
            const z = Math.floor(pz + Math.sin(angle) * dist);
            const cx = Math.floor(x / 16);
            const cz = Math.floor(z / 16);
            const column = world.getLoadedColumn?.(cx, cz);
            if (!column)
                continue;
            // 75% surface spawn, 25% dark cave spawn near the player's depth
            let y;
            if ((serv.randFloat?.() ?? Math.random()) < 0.75) {
                y = findSurfaceY(world, x, z, minY, maxY);
            }
            else {
                const lo = Math.max(minY + 1, Math.floor(player.position.y) - 32);
                const hi = Math.min(maxY - 2, Math.floor(player.position.y) + 32);
                y = lo + Math.floor((serv.randFloat?.() ?? Math.random()) * Math.max(1, hi - lo + 1));
            }
            if (y === undefined || y <= minY || y > maxY - 1)
                continue;
            if (trySpawnAt(world, player, x, y, z, maxY))
                return;
        }
    };
    let tick = 0;
    serv.on('tick', () => {
        tick++;
        if (tick % 20 !== 0)
            return;
        if (serv.difficulty === 0 || serv.gamerules?.doMobSpawning === false)
            return;
        for (const player of serv.players) {
            if (!player || !player.world || (player.gameMode !== 0 && player.gameMode !== 2) || !player.health || player.health <= 0)
                continue;
            if (player.world.environment !== 'normal' && player.world.environment !== 'nether')
                continue;
            if (hostileCount(player.world, player.position) >= 70)
                continue;
            trySpawnForPlayer(player);
        }
    });
};
exports.server = server;
