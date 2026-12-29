"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const vec3_1 = require("vec3");
/**
 * Falling blocks (sand, gravel, concrete powder) driven by the fixed 20 TPS clock.
 *
 * Vanilla schedules a falling-block tick two ticks after placement or a supporting block is
 * removed, then simulates the falling-block entity with gravity 0.04 and drag 0.98 per tick.
 * This module follows the same schedule and motion and places the original block state on landing.
 * The falling block itself is not sent as an entity packet yet; clients see the block removed and
 * then placed at its landing position.
 */
const FALLING_BLOCKS = new Set(['sand', 'red_sand', 'gravel', 'suspicious_sand', 'suspicious_gravel']);
const isFallingBlock = (name) => FALLING_BLOCKS.has(name) || name.endsWith('_concrete_powder');
const canFallThrough = (block) => {
    if (!block)
        return true;
    const n = block.name;
    if (block.material === 'plant' || block.boundingBox === 'empty')
        return true;
    return n === 'air' || n === 'cave_air' || n === 'void_air' || n === 'fire' || n === 'soul_fire' ||
        n === 'water' || n === 'lava' || n === 'bubble_column';
};
const server = function (serv) {
    const mcData = serv.mcData;
    /** @type {Map<string, { world: any, pos: any, due: number }>} */
    const scheduled = new Map();
    /** @type {Array<{ world: any, x: number, z: number, y: number, targetY: number, stateId: number, motionY: number, blockName: string }>} */
    const falling = [];
    const keyOf = (world, pos) => `${world?.worldName ?? 'overworld'}:${pos.x},${pos.y},${pos.z}`;
    const schedule = (world, pos, delay = 2) => {
        const key = keyOf(world, pos);
        if (scheduled.has(key))
            return;
        scheduled.set(key, { world, pos: pos.clone(), due: serv.tickCount + delay });
    };
    const blockAt = async (world, pos) => {
        try {
            return await world.getBlock(pos);
        }
        catch {
            return null;
        }
    };
    const startFalling = async (world, pos, block) => {
        if (!world.getLoadedColumnAt?.(pos))
            return;
        const below = await blockAt(world, pos.offset(0, -1, 0));
        if (!canFallThrough(below))
            return;
        let targetY = pos.y - 1;
        for (let y = pos.y - 1; y >= (world.getLoadedColumnAt(pos)?.minY ?? -64); y--) {
            const b = await blockAt(world, new vec3_1.Vec3(pos.x, y, pos.z));
            if (!canFallThrough(b)) {
                targetY = y + 1;
                break;
            }
            targetY = y;
        }
        const stateId = block.stateId ?? mcData.blocksByName[block.name]?.defaultState ?? 0;
        await serv.setBlock(world, pos, 0, { fallingBlock: true });
        falling.push({
            world,
            x: pos.x,
            z: pos.z,
            y: pos.y,
            targetY,
            stateId,
            motionY: 0,
            blockName: block.name
        });
    };
    serv.once('asap', () => {
        for (const name of mcData.blocksArray.map(b => b.name).filter(isFallingBlock)) {
            serv.onBlockUpdate(name, async (world, block) => {
                const pos = block.position;
                const below = await blockAt(world, pos.offset(0, -1, 0));
                if (canFallThrough(below))
                    schedule(world, pos, 2);
                return false;
            });
        }
    });
    let ticking = false;
    serv.on('tick', async (_delta, tickCount) => {
        if (ticking)
            return;
        ticking = true;
        try {
            for (const [key, entry] of [...scheduled]) {
                if (entry.due > tickCount)
                    continue;
                scheduled.delete(key);
                const block = await blockAt(entry.world, entry.pos);
                if (!block || !isFallingBlock(block.name))
                    continue;
                await startFalling(entry.world, entry.pos, block);
            }
            for (let i = falling.length - 1; i >= 0; i--) {
                const f = falling[i];
                f.motionY = (f.motionY - 0.04) * 0.98;
                f.y += f.motionY;
                if (f.y <= f.targetY) {
                    falling.splice(i, 1);
                    const landing = new vec3_1.Vec3(f.x, f.targetY, f.z);
                    const existing = await blockAt(f.world, landing);
                    if (canFallThrough(existing)) {
                        await serv.setBlock(f.world, landing, f.stateId, { fallingBlock: true });
                    }
                    else {
                        serv.dropItem?.(f.world, landing.offset(0.5, 0.5, 0.5), f.blockName);
                    }
                }
            }
        }
        finally {
            ticking = false;
        }
    });
};
exports.server = server;
