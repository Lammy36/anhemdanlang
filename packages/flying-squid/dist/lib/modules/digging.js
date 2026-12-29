"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = void 0;
const vec3_1 = require("vec3");
const blockDrops_1 = require("../blockDrops");
const player = function (player, serv, { version }) {
    const mcData = serv.mcData;
    function cancelDig({ position, block }) {
        player.sendBlock(position, block.stateId);
    }
    /** a protected block stays, with what is in it */
    const mayDig = (position) => serv.isBlockAllowed?.(position, 0, { player, type: 'updateWorld' }) ?? true;
    player._client.on('block_dig', ({ location, status, face, sequence }) => {
        if (status === 3 || status === 4) {
            const heldItem = player.inventory.slots[36 + player.heldItemSlot];
            if (player.lockInventory || !heldItem || heldItem.type === -1)
                return;
            const count = (status === 4) ? 1 : heldItem.count;
            // TODO: correct position & velocity + physic simulation
            player.behavior('item_drop', {
                blockDropPosition: player.position,
                blockDropWorld: player.world,
                blockDropVelocity: new vec3_1.Vec3(0, 0, 0),
                blockDropId: heldItem.type,
                blockDropDamage: heldItem.metadata,
                blockDropCount: count,
                blockDropPickup: 500,
                blockDropDeath: 60 * 5 * 1000
            }, async (data) => {
                const currentItem = player.inventory.slots[36 + player.heldItemSlot];
                if (currentItem === heldItem && currentItem.count >= count) {
                    dropBlock(data, heldItem);
                    currentItem.count -= count;
                    player.inventory.updateSlot(36 + player.heldItemSlot, currentItem.count ? currentItem : null);
                }
            });
        }
        else if (status === 5) {
            // TODO: Shoot arrow / finish eating
        }
        else if (status === 6) {
            const currentSlot = player.inventory.slots[36 + player.heldItemSlot];
            const offhand = player.inventory.slots[45];
            player.inventory.updateSlot(36 + player.heldItemSlot, offhand);
            player.inventory.updateSlot(45, currentSlot);
        }
        else {
            let pos = new vec3_1.Vec3(location.x, location.y, location.z);
            let directionVector = directionToVector[face];
            if (!directionVector) {
                console.warn(`Unknown face ${face} of ${directionToVector.length} for player ${player.username}`);
                directionVector = new vec3_1.Vec3(0, 0, 0);
            }
            const facedPos = pos.plus(directionVector);
            const columnFaced = player.world.getLoadedColumnAt(facedPos);
            const columnBlock = player.world.getLoadedColumnAt(pos);
            if (!columnFaced || !columnBlock) {
                console.warn(`[Digging] Column not loaded for player ${player.username} at ${pos}`);
                return;
            }
            const facedBlock = columnFaced.getBlock(new vec3_1.Vec3(facedPos.x & 15, facedPos.y, facedPos.z & 15));
            let block;
            if (facedBlock.name === 'fire') {
                block = facedBlock;
                pos = facedPos;
            }
            else {
                block = columnBlock.getBlock(new vec3_1.Vec3(pos.x & 15, pos.y, pos.z & 15));
            }
            if (block.type === 0)
                return;
            if (status === 0) {
                if (player.gameMode === 1) {
                    if (mayDig(pos))
                        void creativeDigging(pos, block, directionVector);
                    else
                        cancelDig({ position: pos, block });
                }
                else {
                    startDigging(pos, sequence, block);
                }
            }
            else if (status === 1 || player.gameMode >= 2) {
                cancelDigging(pos, sequence);
            }
            else if (status === 2) {
                completeDigging(pos, directionVector, sequence, block);
            }
        }
    });
    function diggingTime(block) {
        const customBreakTime = player.customGetBreakTime(block);
        if (customBreakTime !== undefined)
            return customBreakTime * 1000;
        const heldItem = player.inventory.slots[36 + player.heldItemSlot];
        let enchantments = [];
        try {
            enchantments = heldItem?.enchants ?? [];
        }
        catch {
            enchantments = [];
        }
        return block.digTime(heldItem?.type ?? null, false, !!player.inWater, !player.onGround, enchantments, player.effects ?? {});
    }
    let activeDig;
    const sameLocation = (a, b) => a.x === b.x && a.y === b.y && a.z === b.z;
    function stopAnimation(dig) {
        if (!dig)
            return;
        player.clearInterval(dig.animationInterval);
        player._writeOthersNearby('block_break_animation', {
            entityId: dig.animationId,
            location: dig.location,
            destroyStage: -1
        });
    }
    function startDigging(location, sequenceId, block) {
        stopAnimation(activeDig);
        serv.entityMaxId++;
        activeDig = {
            location,
            block,
            animationId: serv.entityMaxId,
            expectedDiggingTime: diggingTime(block),
            lastDestroyState: 0,
            startDiggingTick: serv.tickCount,
            animationInterval: undefined
        };
        if (Number.isFinite(activeDig.expectedDiggingTime) && activeDig.expectedDiggingTime > 0) {
            updateAnimation();
            activeDig.animationInterval = player.setInterval(updateAnimation, 100);
        }
        function updateAnimation() {
            const dig = activeDig;
            if (!dig || !sameLocation(dig.location, location))
                return;
            const currentDiggingTime = Math.max(0, serv.tickCount - dig.startDiggingTick) * 50;
            let newDestroyState = Math.floor(9 * currentDiggingTime / dig.expectedDiggingTime);
            newDestroyState = newDestroyState > 9 ? 9 : newDestroyState;
            if (newDestroyState !== dig.lastDestroyState) {
                player.behavior('breakAnimation', {
                    lastState: dig.lastDestroyState,
                    state: newDestroyState,
                    start: startDigging,
                    timePassed: currentDiggingTime,
                    position: location
                }, ({ state }) => {
                    dig.lastDestroyState = state;
                    player._writeOthersNearby('block_break_animation', {
                        entityId: dig.animationId,
                        location,
                        destroyStage: state
                    });
                });
            }
        }
        if (serv.supportFeature('acknowledgePlayerDigging')) {
            player._client.write('acknowledge_player_digging', {
                sequenceId, // 1.19
                location,
                block: block.stateId,
                status: 0,
                successful: true
            });
        }
    }
    function cancelDigging(location, sequenceId) {
        const dig = activeDig;
        if (!dig || !sameLocation(dig.location, location))
            return;
        stopAnimation(dig);
        activeDig = undefined;
        if (serv.supportFeature('acknowledgePlayerDigging')) {
            player._client.write('acknowledge_player_digging', {
                sequenceId, // 1.19
                location,
                block: dig.block.stateId,
                status: 1,
                successful: true
            });
        }
    }
    /** Survival: the block goes, the tool wears, the drops fall. `done` is called when nobody has cancelled it. */
    async function breakBlock(location, block, directionVector, done) {
        const drops = [];
        const dropBase = {
            blockDropPosition: location.offset(0.5, 0.5, 0.5),
            blockDropWorld: player.world,
            // since 1.13 the metadata is the block state, items do not have it
            blockDropDamage: serv.supportFeature('theFlattening') ? 0 : block.metadata,
            blockDropPickup: 500,
            blockDropDeath: 60 * 5 * 1000
        };
        for (const { id, count } of (0, blockDrops_1.blockDrops)(serv, block, player.inventory.slots[36 + player.heldItemSlot])) {
            drops.push({ ...dropBase, blockDropVelocity: blockDropVelocity(), blockDropId: id, blockDropCount: count });
        }
        const { cancelled } = await player.behavior('dug', {
            position: location,
            block,
            dropBlock: true,
            drops,
            directionVector
        }, async (data) => {
            // its data goes into its item in the same moment as the block goes
            for (const drop of drops)
                if (drop.blockDropId !== undefined)
                    drop.item ??= withData(data.position, drop);
            player.changeBlock(data.position, 0, 0);
            // not for blocks that break instantly
            if ((block.hardness ?? 1) > 0)
                player.wearHeldItem('mine');
            const aboveBlock = await player.world.getBlock(data.position.offset(0, 1, 0));
            if (aboveBlock.material === 'plant') {
                await player.setBlock(data.position.offset(0, 1, 0), 0);
            }
            if (data.dropBlock) {
                drops.forEach(drop => dropBlock(drop, drop.item));
            }
            done?.();
        }, cancelDig);
        return !cancelled;
    }
    player.digBlock = async (position, directionVector = new vec3_1.Vec3(0, 0, 0)) => {
        const block = player.world.getLoadedColumnAt(position)?.getBlock(new vec3_1.Vec3(position.x & 15, position.y, position.z & 15));
        if (!block || block.type === 0 || player.gameMode >= 2)
            return false;
        if (!mayDig(position))
            return false;
        return player.gameMode === 1 ? creativeDigging(position, block, directionVector) : breakBlock(position, block, directionVector);
    };
    const blockDropVelocity = () => new vec3_1.Vec3(serv.randFloat() * 4 - 2, 4, serv.randFloat() * 4 - 2);
    async function completeDigging(location, directionVector, sequenceId, block) {
        const dig = activeDig;
        if (!dig || !sameLocation(dig.location, location))
            return;
        stopAnimation(dig);
        activeDig = undefined;
        const diggingTime = Math.max(0, serv.tickCount - dig.startDiggingTick) * 50;
        let stop = false;
        // const MAX_DIG_DISTANCE = 7
        const MAX_DIG_DISTANCE = 8;
        const digTimeDiff = dig.expectedDiggingTime - diggingTime;
        const DIG_TIME_ALLOWED_THRESHOLD = 50;
        const tooFast = digTimeDiff > DIG_TIME_ALLOWED_THRESHOLD;
        const tooFar = player.position.distanceTo(location) > MAX_DIG_DISTANCE;
        if (tooFar) {
            stop = true;
            await player.behavior('suspiciousDigStopped', {
                tooFast,
                digTimeDiff,
                tooFar,
                location,
                digTimeAllowedThreshold: DIG_TIME_ALLOWED_THRESHOLD,
                actualDiggingTime: diggingTime,
                expectedDiggingTime: dig.expectedDiggingTime,
                stop
            }, (data) => {
                stop = data.stop;
            }, () => {
                stop = false;
            });
        }
        if (!stop && mayDig(location)) {
            const broke = await breakBlock(location, block, directionVector, () => {
                if (!serv.supportFeature('acknowledgePlayerDigging'))
                    return;
                player._client.write('acknowledge_player_digging', {
                    sequenceId, // 1.19
                    location,
                    block: 0,
                    status: 2,
                    successful: true
                });
            });
            if (!broke) {
                player._client.write('block_change', {
                    location,
                    type: block.stateId
                });
                if (serv.supportFeature('acknowledgePlayerDigging')) {
                    player.writePacket('acknowledge_player_digging', {
                        sequenceId,
                        location,
                        block: block.stateId,
                        status: 2,
                        successful: false
                    });
                }
            }
        }
        else {
            player._client.write('block_change', {
                location,
                type: block.stateId
            });
            if (serv.supportFeature('acknowledgePlayerDigging')) {
                player.writePacket('acknowledge_player_digging', {
                    sequenceId, // 1.19
                    location,
                    block: block.stateId,
                    status: 2,
                    successful: false
                });
            }
        }
    }
    /** the item of a drop when the block at `position` has put something into it */
    function withData(position, { blockDropId, blockDropCount, blockDropDamage }) {
        if (!serv.blockData.has(player.world, position))
            return;
        return serv.blockData.itemWithData(player.world, position, new serv.PrismarineItem(blockDropId, blockDropCount ?? 1, blockDropDamage));
    }
    function dropBlock({ blockDropPosition, blockDropWorld, blockDropVelocity, blockDropId, blockDropDamage, blockDropCount, blockDropPickup, blockDropDeath }, item) {
        serv.spawnObject(mcData.entitiesByName[mcData.version['<']('1.11') ? 'Item' : 'item'].id, blockDropWorld, blockDropPosition, {
            velocity: blockDropVelocity,
            item,
            itemId: blockDropId,
            itemDamage: blockDropDamage,
            itemCount: blockDropCount,
            pickupTime: blockDropPickup,
            deathTime: blockDropDeath
        });
    }
    async function creativeDigging(location, block, directionVector) {
        const { cancelled } = await player.behavior('dug', {
            position: location,
            block,
            directionVector,
            drops: [],
            dropBlock: false,
            blockDropCount: 0,
            blockDropPosition: location.offset(0.5, 0.5, 0.5),
            blockDropWorld: player.world,
            blockDropVelocity: blockDropVelocity(),
            blockDropId: block.type,
            blockDropDamage: block.metadata,
            blockDropPickup: 500,
            blockDropDeath: 60 * 5 * 1000
        }, async (data) => {
            player.changeBlock(data.position, 0, 0);
            const aboveBlock = await player.world.getBlock(data.position.offset(0, 1, 0));
            if (aboveBlock.material === 'plant') {
                await player.setBlock(data.position.offset(0, 1, 0), 0);
            }
            if (data.dropBlock)
                dropBlock(data);
        }, cancelDig);
        return !cancelled;
    }
};
exports.player = player;
const directionToVector = [new vec3_1.Vec3(0, -1, 0), new vec3_1.Vec3(0, 1, 0), new vec3_1.Vec3(0, 0, -1), new vec3_1.Vec3(0, 0, 1), new vec3_1.Vec3(-1, 0, 0), new vec3_1.Vec3(1, 0, 0)];
