"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const vec3_1 = require("vec3");
const blockDrops_1 = require("../blockDrops");
/** What machines and scripts do with blocks: the same as a player does, with the same rules, but nobody has to stand there. See docs/blocks.md */
/** a block placed here takes their place */
const REPLACEABLE = /^((cave_|void_)?air|water|lava|bubble_column|(soul_)?fire|snow|vine|light|structure_void|(short_|tall_)?grass|(large_)?fern|dead_?bush|(tall_)?seagrass|warped_roots|crimson_roots|nether_sprouts|hanging_roots|glow_lichen)$/;
/** half of a door, bed, tall plant, double chest or pushed out piston: the other half would stay behind */
const isHalf = (block) => {
    const { half, part, type, extended } = block.getProperties?.() ?? {};
    return half === 'upper' || half === 'lower' || part !== undefined || type === 'left' || type === 'right' || !!extended || block.name === 'piston_head' || block.name === 'moving_piston';
};
const FACINGS = ['south', 'west', 'north', 'east'];
const server = (serv) => {
    const at = (column, { x, y, z }) => column.getBlock(new vec3_1.Vec3(x & 15, y, z & 15));
    const allowed = (position, block, type, player) => serv.isBlockAllowed?.(position, block, { player, type }) ?? true;
    /** something can come here. Water and lava have no solid shape, but `snow` is also the name of a full layer */
    const free = (block) => block.boundingBox === 'empty' && REPLACEABLE.test(block.name);
    /** a player or a mob is in the way */
    const occupied = (world, { x, y, z }) => Object.values(serv.entities).some(e => (e.type === 'player' || e.type === 'mob') && e.world === world && !e.dead &&
        e.gameMode !== 3 && Math.abs(e.position.x - x - 0.5) < 0.8 && Math.abs(e.position.z - z - 0.5) < 0.8 && e.position.y < y + 1 && e.position.y + 1.8 > y);
    serv.breakBlock = async (world, position, { tool, player, drop = true } = {}) => {
        const place = position.floored();
        const column = world.getLoadedColumnAt(place) ?? await world.getColumnAt(place);
        const block = at(column, place);
        if (!block.diggable || (block.hardness ?? -1) < 0 || free(block) && /air$|water|lava/.test(block.name) || !allowed(place, 0, 'updateWorld', player))
            return;
        const metadata = serv.supportFeature('theFlattening') ? 0 : block.metadata;
        const items = (0, blockDrops_1.blockDrops)(serv, block, tool).filter(({ id }) => id !== undefined)
            .map(({ id, count = 1 }) => serv.blockData.itemWithData(world, place, new serv.PrismarineItem(id, count, metadata)));
        await serv.setBlock(world, place, 0, { player, collect: items });
        await serv.containerBroken(world, place, block.name, block.getProperties?.() ?? {}, true, items);
        const above = place.offset(0, 1, 0);
        if (at(column, above)?.material === 'plant')
            await serv.setBlock(world, above, 0, { player });
        if (drop)
            serv.containers.dropStacks(world, place, items);
        return items;
    };
    serv.placeBlock = async (world, position, item, { player, facing = 'north', face = 1 } = {}) => {
        const place = position.floored();
        const column = world.getLoadedColumnAt(place) ?? await world.getColumnAt(place);
        if (!serv.mcData.blocksByName[item.name] || !free(at(column, place)))
            return false;
        const placed = await serv.blockFromItem({ item, player: player ?? { world, crouching: false, gameMode: 0, _client: { write() { } } }, world, placedPosition: place, direction: face, angle: FACINGS.indexOf(facing) * 90 });
        // the handler of the item may have waited for something
        if (!placed || !free(at(column, place)) || placed.block.boundingBox !== 'empty' && occupied(world, place) || !allowed(place, placed.block.id, 'placeBlock', player))
            return false;
        await serv.setBlock(world, place, placed.stateId, { player, item });
        return true;
    };
    serv.moveBlock = (world, from, to, { player, stateId } = {}) => {
        const source = from.floored(), target = to.floored();
        const a = world.getLoadedColumnAt(source), b = world.getLoadedColumnAt(target);
        if (!a || !b)
            return false;
        const block = at(a, source);
        if (block.type === 0 || isHalf(block) || !free(at(b, target)) || occupied(world, target) || !allowed(source, 0, 'updateWorld', player) || !allowed(target, block.type, 'placeBlock', player))
            return false;
        const moved = serv.blockData.take(world, source);
        // what is saved there cannot be read
        if (!moved && serv.blockData.has(world, source))
            return false;
        const failed = (err) => { serv.emit('error', err); };
        // both in one go: nobody can see it twice or not at all
        serv.setBlock(world, target, stateId ?? block.stateId, { player, moved }).catch(failed);
        const key = `${source.x},${source.y},${source.z}`, entity = a.blockEntities?.[key];
        if (entity) {
            delete a.blockEntities[key];
            const [x, y, z] = [target.x, target.y, target.z].map(value => ({ type: 'int', value }));
            b.blockEntities[`${target.x},${target.y},${target.z}`] = { ...entity, x, y, z };
        }
        serv.setBlock(world, source, 0, { player }).catch(failed);
        return true;
    };
};
exports.server = server;
