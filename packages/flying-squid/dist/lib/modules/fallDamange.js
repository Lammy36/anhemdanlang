"use strict";
// part of physics for entities
// TODO implement modifiers and armour damage
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const isPlayer = (arg) => arg.type === 'player';
const isInSurvival = (arg) => arg.gameMode === 0 || arg.gameMode === 2;
const server = function (serv) {
    const highestPosEntitiesMap = {};
    const RESET_BLOCKS = new Set(['water', 'lava', 'ladder', 'vine', 'scaffolding', 'weeping_vines', 'twisting_vines', 'cave_vines', 'cave_vines_plant', 'sweet_berry_bush', 'powder_snow', 'cobweb']);
    const resetsFall = (block) => block && RESET_BLOCKS.has(block.name);
    serv.on('tick', async () => {
        for (const [id, entity] of Object.entries(serv.entities)) {
            if (!entity.ready)
                continue;
            // dropped items, arrows, ... have no health: a fall would only play the hit sound
            if (entity.type !== 'player' && entity.type !== 'mob')
                continue;
            if (isPlayer(entity)) {
                if (!isInSurvival(entity) || entity.flying || !entity.enableFallDamage) {
                    delete highestPosEntitiesMap[id];
                    continue;
                }
            }
            if (entity.isInWater || entity.isInLava) {
                delete highestPosEntitiesMap[id];
                continue;
            }
            let block;
            try {
                block = await entity.world.getBlock(entity.position);
            }
            catch { }
            if (resetsFall(block)) {
                delete highestPosEntitiesMap[id];
                continue;
            }
            const currentY = entity.position.y;
            if (entity.onGround) {
                const highestFallY = highestPosEntitiesMap[id];
                if (highestFallY !== undefined) {
                    const fallDistance = highestFallY - currentY;
                    if (fallDistance > 3) {
                        const damage = Math.ceil(fallDistance - 3);
                        serv.hurt?.(entity, damage, { bypassArmor: true, knockback: 0, source: 'fall' });
                    }
                    delete highestPosEntitiesMap[id];
                }
            }
            else {
                const highestY = Math.max(highestPosEntitiesMap[id] ?? -Infinity, currentY);
                highestPosEntitiesMap[id] = highestY;
            }
        }
    });
};
exports.server = server;
const player = function (player, serv) {
    player.enableFallDamage ??= true;
};
exports.player = player;
