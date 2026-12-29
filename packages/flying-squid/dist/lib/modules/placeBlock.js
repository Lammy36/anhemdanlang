"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const durability_1 = require("./durability");
const vec3_1 = require("vec3");
const windowClicks_1 = require("../windowClicks");
const materialToSound = {
    undefined: 'stone',
    rock: 'stone',
    dirt: 'grass',
    plant: 'grass',
    wool: 'cloth',
    web: 'cloth',
    wood: 'wood'
};
/** sound group of a block for its place sound (1.8 materials, or the 1.13+ tool tags minecraft-data has as `material`) */
function soundGroupOf(block) {
    const material = block.material ?? '';
    if (materialToSound[material])
        return materialToSound[material];
    const { name } = block;
    if (name.includes('glass'))
        return 'glass';
    if (name.includes('wool') || name.includes('carpet'))
        return 'cloth';
    if (name.includes('snow'))
        return 'snow';
    if (name.includes('sand'))
        return 'sand';
    if (material.includes('mineable/axe'))
        return 'wood';
    if (material.includes('leaves') || material.includes('plant') || name === 'grass_block' || name.endsWith('_grass'))
        return 'grass';
    if (material.includes('mineable/shovel'))
        return 'gravel';
    return 'stone';
}
const server = (serv, { version }) => {
    const mcData = serv.mcData;
    const itemPlaceHandlers = new Map();
    serv.placeItem = (data) => {
        const handler = itemPlaceHandlers.get(data.item.type);
        return handler ? handler(data) : (serv.supportFeature('theFlattening') ? {} : { id: data.item.type, data: data.item.metadata });
    };
    serv.blockFromItem = async ({ item, player, world, direction, angle, placedPosition, half = direction === 0 ? 'top' : 'bottom', directionVector = directionToVector[direction], referencePosition = placedPosition.minus(directionVector) }) => {
        const { id, data } = await serv.placeItem({
            item,
            angle,
            direction,
            player,
            referencePosition,
            placedPosition,
            directionVector,
            properties: {
                rotation: Math.floor(angle / 22.5 + 0.5) & 0xF,
                axis: directionToAxis[direction],
                facing: directionToFacing[Math.floor(angle / 90 + 0.5) & 0x3],
                half,
                waterlogged: (await world.getBlock(placedPosition)).type === mcData.blocksByName.water.id
            }
        }) ?? {};
        const block = mcData.blocks[id];
        if (!block || serv.blacklistedBlocks?.has(block.name))
            return;
        return { block, stateId: serv.supportFeature('theFlattening') ? block.minStateId + data : id << 4 | data };
    };
    /**
     * The handler is called when an item of the given type is
     * used to place a block. Arguments are the item, direction
     * and angle
     * It should return the id and data of the block to place
     */
    serv.onItemPlace = (name, handler, warn = true) => {
        const item = mcData.itemsByName[name] ?? mcData.blocksByName[name];
        if (!item) {
            serv.warn(`Unknown item or block ${name}`);
            return;
        }
        if (itemPlaceHandlers.has(item.id) && warn) {
            serv.warn(`onItemPlace handler was registered twice for ${name}`);
        }
        itemPlaceHandlers.set(item.id, handler);
    };
    serv.itemUseHandlers = new Map();
    serv.onItemUse = (name, handler) => {
        const item = mcData.itemsByName[name] ?? mcData.blocksByName[name];
        if (!item) {
            serv.warn(`[onItemUse] Unknown item or block ${name}`);
            return;
        }
        serv.itemUseHandlers.set(item.id, handler);
    };
    if (serv.supportFeature('theFlattening')) {
        const parseValue = (value, state) => {
            if (state.type === 'enum') {
                return state.values.indexOf(value);
            }
            if (state.type === 'bool') {
                return value ? 0 : 1;
            }
            return parseInt(value, 10);
        };
        serv.setBlockDataProperties = (baseData, states, properties) => {
            let data = 0;
            let offset = 1;
            for (let i = states.length - 1; i >= 0; i--) {
                const prop = states[i];
                let value = baseData % prop.num_values;
                baseData = Math.floor(baseData / prop.num_values);
                if (properties[prop.name]) {
                    value = parseValue(properties[prop.name], prop);
                }
                data += offset * value;
                offset *= prop.num_values;
            }
            return data;
        };
        // Register default handlers for item -> block conversion
        for (const name of Object.keys(mcData.itemsByName)) {
            const block = mcData.blocksByName[name];
            if (block) {
                if (block.states && block.states.length > 0) {
                    serv.onItemPlace(name, ({ properties }) => {
                        const data = block.defaultState - block.minStateId;
                        return { id: block.id, data: serv.setBlockDataProperties(data, block.states, properties) };
                    });
                }
                else {
                    serv.onItemPlace(name, () => {
                        return { id: block.id, data: 0 };
                    });
                }
            }
        }
    }
    const blockInteractHandler = new Map();
    serv.interactWithBlock = async (data) => {
        const handler = blockInteractHandler.get(data.block.type);
        return handler ? handler(data) : false;
    };
    /**
     * The handler is called when a player interact with a block
     * of the given type. Arguments are the block and the player
     * It should return true if the block placement should be
     * cancelled.
     */
    serv.onBlockInteraction = (name, handler) => {
        const block = mcData.blocksByName[name];
        if (blockInteractHandler.has(block.id)) {
            serv.warn(`onBlockInteraction handler was registered twice for ${name}`);
        }
        blockInteractHandler.set(block.id, handler);
    };
    const { blocksArray: blocks } = serv.mcData;
    // todo use map for speed
    // doors/gates opening/closing
    const blocksWithOpenState = blocks.filter(b => ['_door', '_gate', '_trapdoor'].some(predicate => b.name.endsWith(predicate))).map((b) => b.name);
    for (const block of blocksWithOpenState) {
        serv.onBlockInteraction(block, ({ block, player }) => {
            const thisBlock = block;
            const toggleDoorState = async (pos) => {
                const block = await player.world.getBlock(pos);
                if (block?.type !== thisBlock.type)
                    return;
                const props = {
                    ...block.getProperties(),
                };
                props.open = !props.open;
                const newBlock = serv.PrismarineBlock.fromProperties(block.type, props, block.biome.id);
                player.setBlock(block.position, newBlock.stateId);
            };
            toggleDoorState(block.position);
            if (block.getProperties().half) {
                toggleDoorState(block.position.offset(0, block.getProperties().half === 'upper' ? -1 : 1, 0));
            }
            return true;
        });
    }
    const commandBlocks = blocks.filter(b => b.name.endsWith('command_block')).map((b) => b.name);
    for (const block of commandBlocks) {
        serv.onBlockInteraction(block, ({ block, player }) => {
            const { Command } = serv.getCommandBlockData(block) ?? {};
            if (Command) {
                player.chat(Command);
            }
            else {
                player.chat('No entity data');
            }
            return true;
        });
    }
};
exports.server = server;
const player = function (player, serv, { version }) {
    /** the last click on a block, and if the block took it */
    let blockClick;
    let lastPlaceSequence;
    const canPlaceHeldItem = (item) => !!item && item.type !== -1 && !!serv.mcData.blocksByName[item.name];
    const rollback = (position, heldItem) => {
        if (!canPlaceHeldItem(heldItem))
            return;
        void player.world.getBlock(position).then((block) => {
            player._client.write('block_change', {
                location: position,
                type: serv.supportFeature('theFlattening') ? block.stateId : block.type,
                metadata: block.metadata
            });
        }).catch(() => { });
    };
    player._client.on('block_place', async ({ direction, location, cursorY, hand = 0, sequence }) => {
        if (hand !== 0)
            return; // todo-low implement offhand
        if (sequence !== undefined && sequence === lastPlaceSequence)
            return;
        if (sequence !== undefined)
            lastPlaceSequence = sequence;
        const heldItem = player.inventory.slots[36 + player.heldItemSlot];
        let clickTaken;
        blockClick = { time: serv.tickCount, taken: new Promise(resolve => { clickTaken = resolve; }) };
        // a chunk that fails to load must not leave the next item use waiting
        const interact = async (block) => {
            let taken = false;
            try {
                taken = !player.crouching && await serv.interactWithBlock({ block, player });
            }
            finally {
                clickTaken(taken);
            }
            return taken;
        };
        const referencePosition = new vec3_1.Vec3(location.x, location.y, location.z);
        const block = await player.world.getBlock(referencePosition).catch((err) => { clickTaken(false); throw err; });
        block.position = referencePosition;
        //@ts-ignore TODO
        block.direction = direction;
        if (direction === -1) {
            rollback(referencePosition, heldItem);
            return;
        }
        const directionVector = block.boundingBox === 'empty' ? new vec3_1.Vec3(0, 0, 0) : directionToVector[direction];
        const placedPosition = referencePosition.plus(directionVector);
        if (await interact(block)) {
            // cancel optimistic placement
            rollback(placedPosition, heldItem);
            return;
        }
        if (player.gameMode >= 2) {
            rollback(placedPosition, heldItem);
            return;
        }
        if (!heldItem || direction === -1 || heldItem.type === -1) {
            return;
        }
        if (placedPosition.equals(player.position.floored())) {
            rollback(placedPosition, heldItem);
            return;
        }
        const dx = player.position.x - (placedPosition.x + 0.5);
        const dz = player.position.z - (placedPosition.z + 0.5);
        const angle = Math.atan2(dx, -dz) * 180 / Math.PI + 180; // Convert to [0,360[
        if (serv.supportFeature('blockPlaceHasIntCursor'))
            cursorY /= 16;
        let half = cursorY > 0.5 ? 'top' : 'bottom';
        if (direction === 0)
            half = 'top';
        else if (direction === 1)
            half = 'bottom';
        const placed = await serv.blockFromItem({ item: heldItem, player, world: player.world, direction, angle, half, directionVector, referencePosition, placedPosition });
        if (!placed) {
            rollback(placedPosition, heldItem);
            return;
        }
        const { block: newBlock, stateId } = placed;
        if (serv.isBlockAllowed && !serv.isBlockAllowed(placedPosition, newBlock.id, { player, type: 'placeBlock' })) {
            rollback(placedPosition, heldItem);
            return;
        }
        player.emit('blockPlaced', newBlock);
        const sound = 'dig.' + soundGroupOf(newBlock);
        serv.playSound(sound, player.world, placedPosition.offset(0.5, 0.5, 0.5), {
            pitch: 0.8
        });
        // the block can take something out of its item, also from the last one
        const item = (0, windowClicks_1.withCount)(heldItem, 1);
        if ((0, durability_1.wearOf)(heldItem.name, 'use')) {
            player.wearHeldItem('use');
        }
        else if (player.gameMode === 0) {
            heldItem.count--;
            if (heldItem.count === 0) {
                player.inventory.updateSlot(36 + player.heldItemSlot, null);
            }
            else {
                player.inventory.updateSlot(36 + player.heldItemSlot, heldItem);
            }
        }
        player.setBlock(placedPosition, stateId, { player, item });
    });
    let lastItemUse = -1;
    player._client.on('use_item', async ({ hand = 0, rotation }) => {
        if (lastItemUse === serv.tickCount)
            return;
        lastItemUse = serv.tickCount;
        // the click carries the look direction (1.21.2+): it can arrive before the look packet of the same tick, buckets / pearls aim with it
        if (typeof rotation?.x === 'number' && typeof rotation?.y === 'number') {
            const toByte = (f) => { let b = Math.floor((f % 360) * 256 / 360); if (b < -128)
                b += 256;
            else if (b > 127)
                b -= 256; return b; };
            player.yaw = toByte(rotation.x);
            player.pitch = toByte(rotation.y);
        }
        // clients can send this right after a click on a block. A chest that was opened with a water bucket in the hand must not get wet
        if (blockClick && lastItemUse - blockClick.time < 2 && await blockClick.taken)
            return;
        const heldItem = player.inventory.slots[hand === 0 ? 36 + player.heldItemSlot : 45];
        if (!heldItem || heldItem.type === -1)
            return;
        const handler = serv.itemUseHandlers.get(heldItem.type);
        if (handler) {
            handler({ item: heldItem, slot: hand === 0 ? player.heldItemSlot : 45, player });
        }
    });
};
exports.player = player;
const directionToVector = [new vec3_1.Vec3(0, -1, 0), new vec3_1.Vec3(0, 1, 0), new vec3_1.Vec3(0, 0, -1), new vec3_1.Vec3(0, 0, 1), new vec3_1.Vec3(-1, 0, 0), new vec3_1.Vec3(1, 0, 0)];
const directionToAxis = ['y', 'y', 'z', 'z', 'x', 'x'];
const directionToFacing = ['south', 'west', 'north', 'east',];
