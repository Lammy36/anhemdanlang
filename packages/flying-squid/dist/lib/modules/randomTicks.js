"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const vec3_1 = require("vec3");
/**
 * Vanilla-style random block ticks on the fixed 20 TPS clock.
 *
 * Every 16x16x16 section of a loaded chunk gets three random positions per tick, like Java's
 * LevelChunk#tick. This drives crop growth, farmland hydration, grass spread and leaf decay.
 * All randomness comes from the server's seeded RNG, so a seed and tick-numbered input sequence
 * produce repeatable results.
 */
const CROPS = {
    wheat: { max: 7, support: 'farmland', light: 9 },
    carrots: { max: 7, support: 'farmland', light: 9 },
    potatoes: { max: 7, support: 'farmland', light: 9 },
    beetroots: { max: 3, support: 'farmland', light: 9 },
    melon_stem: { max: 7, support: 'farmland', light: 9 },
    pumpkin_stem: { max: 7, support: 'farmland', light: 9 },
    nether_wart: { max: 3, support: 'soul_sand', light: 0 }
};
const server = function (serv) {
    const mcData = serv.mcData;
    const stateIdOf = (name, props = {}) => {
        const block = mcData.blocksByName[name];
        if (!block)
            return undefined;
        let offset = 0;
        for (const state of block.states ?? []) {
            const values = state.values
                ? state.values.map(String)
                : state.type === 'bool'
                    ? ['true', 'false']
                    : Array.from({ length: state.num_values }, (_, i) => String(i));
            const raw = props[state.name];
            const want = raw === undefined
                ? (state.type === 'bool' ? 'false' : values[0])
                : String(raw);
            const index = values.indexOf(want);
            offset = offset * state.num_values + (index < 0 ? 0 : index);
        }
        return block.minStateId + offset;
    };
    const propsOf = (block) => {
        try {
            return block.getProperties?.() ?? {};
        }
        catch {
            return {};
        }
    };
    const isWater = (block) => block?.name === 'water';
    const isPassable = (block) => !block || block.boundingBox !== 'block';
    const isLog = (block) => {
        const n = block?.name ?? '';
        return n.endsWith('_log') || n.endsWith('_wood') || n === 'mangrove_roots';
    };
    const local = (x, y, z) => new vec3_1.Vec3(x & 15, y, z & 15);
    const columnAt = (world, column, x, y, z) => {
        if (!world?.getLoadedColumnAt)
            return column;
        try {
            return world.getLoadedColumnAt(new vec3_1.Vec3(x, y, z)) ?? column;
        }
        catch {
            return column;
        }
    };
    const lightAt = (world, column, x, y, z) => {
        const col = columnAt(world, column, x, y, z);
        try {
            return Math.max(col.getSkyLight(local(x, y, z)), col.getBlockLight(local(x, y, z)));
        }
        catch {
            return 0;
        }
    };
    const blockAt = (world, column, x, y, z) => {
        const col = columnAt(world, column, x, y, z);
        try {
            return col.getBlock(local(x, y, z));
        }
        catch {
            return null;
        }
    };
    const hasWaterNearby = (world, column, x, y, z) => {
        for (let dx = -4; dx <= 4; dx++) {
            for (let dz = -4; dz <= 4; dz++) {
                if (Math.abs(dx) === 4 && Math.abs(dz) === 4)
                    continue;
                for (let dy = 0; dy <= 1; dy++) {
                    if (isWater(blockAt(world, column, x + dx, y + dy, z + dz)))
                        return true;
                }
            }
        }
        return false;
    };
    const hasLogNearby = (world, column, x, y, z, radius = 4) => {
        for (let dx = -radius; dx <= radius; dx++) {
            for (let dy = -radius; dy <= radius; dy++) {
                for (let dz = -radius; dz <= radius; dz++) {
                    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > radius)
                        continue;
                    if (isLog(blockAt(world, column, x + dx, y + dy, z + dz)))
                        return true;
                }
            }
        }
        return false;
    };
    /** 1 / (floor(25 / growthSpeed) + 1), vanilla's crop growth chance per random tick. */
    const growthChance = (speed) => 1 / (Math.floor(25 / Math.max(1, speed)) + 1);
    const growthSpeed = (world, column, x, y, z) => {
        let speed = 1;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                const below = blockAt(world, column, x + dx, y - 1, z + dz);
                if (below?.name === 'farmland') {
                    const moisture = Number(propsOf(below).moisture ?? 0);
                    speed += moisture > 0 ? 3 : 0.75;
                }
            }
        }
        return speed;
    };
    /** Applies one random tick to a block; returns the new state id or undefined when unchanged. */
    serv.randomTickBlock = (column, x, y, z, world) => {
        const block = blockAt(world, column, x, y, z);
        if (!block)
            return undefined;
        const name = block.name;
        const props = propsOf(block);
        // Farmland hydration: water within four blocks keeps it moist, otherwise it dries out.
        if (name === 'farmland') {
            const moisture = Number(props.moisture ?? 0);
            if (hasWaterNearby(world, column, x, y, z))
                return moisture === 7 ? undefined : stateIdOf('farmland', { moisture: 7 });
            if (moisture > 0)
                return stateIdOf('farmland', { moisture: moisture - 1 });
            return undefined;
        }
        // Crops grow on their support block when light and random tick chance allow it.
        const crop = CROPS[name];
        if (crop) {
            const below = blockAt(world, column, x, y - 1, z);
            if (below?.name !== crop.support)
                return undefined;
            if (lightAt(world, column, x, y, z) < crop.light)
                return undefined;
            const age = Number(props.age ?? 0);
            if (age >= crop.max)
                return undefined;
            const moisture = crop.support === 'farmland' ? Number(propsOf(below).moisture ?? 0) : 0;
            const speed = growthSpeed(world, column, x, y, z);
            if ((serv.randFloat?.() ?? Math.random()) >= growthChance(speed))
                return undefined;
            return stateIdOf(name, { ...props, age: age + 1 });
        }
        // Grass spreads to nearby dirt with enough light and open space.
        if (name === 'grass_block') {
            if (lightAt(world, column, x, y + 1, z) < 9 || !isPassable(blockAt(world, column, x, y + 1, z)))
                return undefined;
            for (let attempt = 0; attempt < 3; attempt++) {
                const dx = (serv.randInt?.(-1, 1) ?? 0);
                const dy = (serv.randInt?.(-3, 1) ?? 0);
                const dz = (serv.randInt?.(-1, 1) ?? 0);
                const target = blockAt(world, column, x + dx, y + dy, z + dz);
                if (target?.name !== 'dirt')
                    continue;
                if (lightAt(world, column, x + dx, y + dy + 1, z + dz) < 4)
                    continue;
                if (!isPassable(blockAt(world, column, x + dx, y + dy + 1, z + dz)))
                    continue;
                const stateId = stateIdOf('grass_block', { snowy: false });
                return stateId === undefined ? undefined : { x: x + dx, y: y + dy, z: z + dz, stateId };
            }
            return undefined;
        }
        // Leaves decay when they are not persistent and no log is within four blocks.
        if (name.endsWith('_leaves')) {
            const persistent = props.persistent === true || props.persistent === 'true';
            if (persistent)
                return undefined;
            if (Number(props.distance ?? 1) < 7)
                return undefined;
            if (hasLogNearby(world, column, x, y, z))
                return undefined;
            return stateIdOf('air', {}) ?? 0;
        }
        // Saplings advance their growth stage and eventually grow a simple oak tree.
        if (name.endsWith('_sapling')) {
            if (lightAt(world, column, x, y, z) < 9)
                return undefined;
            const stage = Number(props.stage ?? 0);
            if (stage === 0) {
                const next = { ...props, stage: 1 };
                return stateIdOf(name, next);
            }
            if ((serv.randFloat?.() ?? Math.random()) < 1 / 7) {
                // Only oak trees are generated here; other saplings stay ready until a full tree generator exists.
                if (name === 'oak_sapling' && world)
                    serv.growOakTree?.(world, x, y, z).catch?.(err => serv.warn?.(`oak tree growth failed: ${err}`));
            }
            return undefined;
        }
        return undefined;
    };
    const randomTickColumn = async (world, column, chunkX, chunkZ, players) => {
        const minY = column.minY ?? -64;
        const sections = column.sections?.length ?? Math.ceil((column.worldHeight ?? 384) / 16);
        for (let section = 0; section < sections; section++) {
            for (let i = 0; i < 3; i++) {
                const lx = serv.randInt ? serv.randInt(0, 15) : Math.floor(Math.random() * 16);
                const lz = serv.randInt ? serv.randInt(0, 15) : Math.floor(Math.random() * 16);
                const ly = minY + section * 16 + (serv.randInt ? serv.randInt(0, 15) : Math.floor(Math.random() * 16));
                const block = blockAt(world, column, lx, ly, lz);
                if (!block || block.type === 0)
                    continue;
                const name = block.name;
                if (!(name in CROPS) && name !== 'farmland' && name !== 'grass_block' && !name.endsWith('_leaves') && !name.endsWith('_sapling'))
                    continue;
                const x = chunkX * 16 + lx;
                const z = chunkZ * 16 + lz;
                const next = serv.randomTickBlock(column, x, ly, z, world);
                if (typeof next === 'number') {
                    await serv.setBlock(world, new vec3_1.Vec3(x, ly, z), next, { randomTick: true });
                }
                else if (next && typeof next === 'object') {
                    await serv.setBlock(world, new vec3_1.Vec3(next.x, next.y, next.z), next.stateId, { randomTick: true });
                }
            }
        }
    };
    // A minimal deterministic oak tree for sapling growth (trunk + two leaf layers).
    serv.growOakTree = async (world, x, y, z) => {
        if (!world)
            return false;
        const height = 4 + (serv.randInt ? serv.randInt(0, 1) : 0);
        const positions = [];
        const add = (dx, dy, dz, name) => positions.push({ dx, dy, dz, name });
        for (let dy = 0; dy < height; dy++) add(0, dy, 0, 'oak_log');
        for (let dy = height - 2; dy <= height + 1; dy++) {
            const radius = dy >= height ? 1 : 2;
            for (let dx = -radius; dx <= radius; dx++) {
                for (let dz = -radius; dz <= radius; dz++) {
                    if (dx === 0 && dz === 0 && dy < height)
                        continue;
                    if (Math.abs(dx) === radius && Math.abs(dz) === radius && (dy === height + 1 || (serv.randFloat ? serv.randFloat() < 0.5 : Math.random() < 0.5)))
                        continue;
                    add(dx, dy, dz, 'oak_leaves');
                }
            }
        }
        for (const target of positions) {
            const pos = new vec3_1.Vec3(x + target.dx, y + target.dy, z + target.dz);
            const existing = await world.getBlock(pos);
            if (existing && existing.type !== 0 && existing.boundingBox !== 'empty' && existing.material !== 'plant') {
                return false;
            }
        }
        for (const target of positions) {
            const { dx, dy, dz, name } = target;
            const wx = x + dx, wy = y + dy, wz = z + dz;
            const state = stateIdOf(name, name.endsWith('_leaves') ? { distance: 1, persistent: false, waterlogged: false } : {});
            if (state !== undefined)
                await serv.setBlock(world, new vec3_1.Vec3(wx, wy, wz), state, { tree: true });
        }
        return true;
    };
    let tick = 0;
    let ticking = false;
    serv.on('tick', async () => {
        if (ticking)
            return;
        ticking = true;
        try {
        tick++;
        // Random ticks run every tick; keep a small guard so a world without players does no work.
        for (const world of Object.values(serv.worlds ?? {})) {
            if (!world || !world.columns)
                continue;
            const players = serv.players.filter(p => p.world === world && p.health > 0);
            if (!players.length)
                continue;
            for (const [key, column] of Object.entries(world.columns)) {
                if (!column)
                    continue;
                const [chunkX, chunkZ] = key.split(',').map(Number);
                if (!Number.isFinite(chunkX) || !Number.isFinite(chunkZ))
                    continue;
                const cx = chunkX * 16 + 8;
                const cz = chunkZ * 16 + 8;
                if (!players.some(p => Math.abs(p.position.x - cx) <= 128 && Math.abs(p.position.z - cz) <= 128))
                    continue;
                await randomTickColumn(world, column, chunkX, chunkZ, players);
            }
        }
        }
        finally {
            ticking = false;
        }
    });
};
exports.server = server;
