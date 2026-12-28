"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const vec3_1 = require("vec3");
const itemComponents_1 = require("../itemComponents");
const columnOf = ({ x, z }) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
const keyOf = ({ x, y, z }) => `${x},${y},${z}`;
const inColumn = ({ x, y, z }) => new vec3_1.Vec3(x & 15, y, z & 15);
const int = (value) => ({ type: 'int', value });
const string = (value) => ({ type: 'string', value });
const server = (serv) => {
    const byBlock = new Map(), byId = new Map();
    /** by world and column */
    const worlds = new Map();
    const flat = serv.supportFeature('theFlattening');
    const loadedColumn = (world, position) => world.getLoadedColumnAt(position);
    const nameIn = (column, position) => {
        const state = column.getBlockStateId(inColumn(position));
        return (flat ? serv.mcData.blocksByStateId[state] : serv.mcData.blocks[state >> 4])?.name;
    };
    const entryAt = (world, position) => worlds.get(world)?.get(columnOf(position))?.get(keyOf(position));
    function remember(entry) {
        let columns = worlds.get(entry.world);
        if (!columns)
            worlds.set(entry.world, columns = new Map());
        const entries = columns.get(columnOf(entry.position));
        if (entries)
            entries.set(keyOf(entry.position), entry);
        else
            columns.set(columnOf(entry.position), new Map([[keyOf(entry.position), entry]]));
    }
    function add(entry, how) {
        const { world, position, type } = entry, column = loadedColumn(world, position), key = keyOf(position);
        remember(entry);
        column.blockEntities ??= {};
        column.blockEntities[key] = {
            id: string(type.id), x: int(position.x), y: int(position.y), z: int(position.z),
            data: { type: 'list', value: { type: 'string', get value() { return (0, itemComponents_1.toPieces)(type.save ? type.save(entry.data) : entry.data); } } }
        };
        if (how !== 'loaded')
            world.saveAt(position);
        type.added?.(entry.data, entry, how);
    }
    function forget(world, position) {
        const key = keyOf(position), column = loadedColumn(world, position);
        worlds.get(world)?.get(columnOf(position))?.delete(key);
        if (column?.blockEntities?.[key]) {
            delete column.blockEntities[key];
            world.saveAt(position);
        }
    }
    /** A block may have changed: the data of the old one goes, a new one gets its own. Does nothing when both are there already. */
    function update(world, position, cause = {}) {
        const column = loadedColumn(world, position);
        if (!column)
            return;
        const name = nameIn(column, position), old = entryAt(world, position), type = byBlock.get(name);
        if (old?.block === name)
            return;
        if (old)
            forget(world, position);
        if (old && !old.unreadable) {
            const items = (old.type.contents?.(old.data) ?? []).filter((item) => !!item);
            if (cause.collect)
                cause.collect.push(...items);
            else if (items.length)
                serv.containers.dropStacks?.(world, old.position, items);
            old.type.removed?.(old.data, old, 'broken');
        }
        if (!type)
            return;
        const place = { world, position: new vec3_1.Vec3(position.x, position.y, position.z), block: name };
        if (cause.moved?.type === type)
            add({ ...cause.moved, ...place }, 'moved');
        else
            add({ ...place, type, data: type.create(place, cause) }, 'placed');
    }
    /** the data of a column that was just loaded, or of one type that is new */
    function load(world, corner, only) {
        const column = loadedColumn(world, corner);
        for (const entity of Object.values(column?.blockEntities ?? {})) {
            const type = byId.get(entity?.id?.value);
            if (!type || only && type !== only)
                continue;
            const position = new vec3_1.Vec3(entity.x.value, entity.y.value, entity.z.value), block = nameIn(column, position);
            // left over from another block
            if (byBlock.get(block) !== type)
                continue;
            const place = { world, position, block: block };
            try {
                const pieces = entity.data?.value?.value;
                const data = Array.isArray(pieces) ? (type.load ?? (saved => saved))((0, itemComponents_1.fromPieces)(pieces), place) : type.upgrade?.(entity, place);
                add({ ...place, type, data: data ?? type.create(place, {}) }, 'loaded');
            }
            catch (err) {
                serv.warn(`The data of ${block} at ${position} cannot be read, it stays in the save as it is: ${err.message}`);
                remember({ ...place, type, data: undefined, unreadable: true });
            }
        }
    }
    function unload(world, corner) {
        const entries = worlds.get(world)?.get(columnOf(corner));
        worlds.get(world)?.delete(columnOf(corner));
        for (const entry of entries?.values() ?? [])
            if (!entry.unreadable)
                entry.type.removed?.(entry.data, entry, 'unloaded');
    }
    serv.itemData = { get: itemComponents_1.getItemData, set: itemComponents_1.setItemData };
    const watched = new Set();
    serv.blockData = {
        register(type) {
            if (byId.has(type.id))
                throw Error(`There is already block data with the id ${type.id}`);
            for (const name of type.blocks) {
                if (!serv.mcData.blocksByName[name])
                    throw Error(`${type.id}: there is no block ${name}`);
                if (byBlock.has(name))
                    throw Error(`${type.id}: ${name} already has the data of ${byBlock.get(name).id}`);
            }
            byId.set(type.id, type);
            for (const name of type.blocks)
                byBlock.set(name, type);
            for (const world of watched)
                for (const { chunkX, chunkZ } of world.getColumns())
                    load(world, { x: +chunkX * 16, y: 0, z: +chunkZ * 16 }, type);
            const find = (world, position) => {
                const entry = entryAt(world, position);
                return entry?.type === type ? entry.data : undefined;
            };
            return {
                at(world, position) {
                    const known = find(world, position);
                    if (known !== undefined)
                        return known;
                    // a block that did not come from `setBlock`: made by the world generator, or older than the registration
                    update(world, position);
                    return find(world, position);
                },
                changed: (world, position) => { world.saveAt(position); },
                *all() {
                    for (const columns of worlds.values())
                        for (const entries of columns.values())
                            for (const entry of entries.values())
                                if (entry.type === type && !entry.unreadable)
                                    yield entry;
                }
            };
        },
        itemWithData(world, position, item) {
            const entry = entryAt(world, position);
            if (entry?.type.toItem && !entry.unreadable && item.name === entry.block)
                entry.type.toItem(entry.data, item);
            return item;
        },
        has: (world, position) => !!entryAt(world, position),
        update,
        take(world, position) {
            const entry = entryAt(world, position);
            if (!entry || entry.unreadable)
                return;
            forget(world, position);
            entry.type.removed?.(entry.data, entry, 'moved');
            return entry;
        },
        watch(world) {
            if (watched.has(world))
                return;
            watched.add(world);
            const changed = (_before, { position }) => { update(world, position); };
            const loaded = (corner) => { unload(world, corner); load(world, corner); };
            const unloaded = (corner) => { unload(world, corner); };
            // before those of plugins: they can ask for the data
            world.prependListener('blockUpdate', changed);
            world.prependListener('chunkColumnLoad', loaded);
            world.prependListener('chunkColumnUnload', unloaded);
            serv.cleanupFunctions?.push(() => { world.off('blockUpdate', changed); world.off('chunkColumnLoad', loaded); world.off('chunkColumnUnload', unloaded); });
            for (const { chunkX, chunkZ } of world.getColumns())
                load(world, { x: +chunkX * 16, y: 0, z: +chunkZ * 16 });
        }
    };
    serv.on('worldRemoved', () => {
        for (const world of watched)
            if (!Object.values(serv.worlds).includes(world)) {
                watched.delete(world);
                worlds.delete(world);
            }
    });
};
exports.server = server;
