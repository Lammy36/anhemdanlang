"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entity = exports.server = void 0;
const isPlayer = (arg) => arg.type === 'player';
const server = function (serv) {
    let ticking = false;
    serv.on('tick', function (delta) {
        if (ticking || delta > 1) {
            return;
        }
        ticking = true;
        Promise.all(Object.keys(serv.entities).map(async (id) => {
            const entity = serv.entities[id];
            if (!entity.ready)
                return;
            if (entity.deathTime && (serv.tickCount - (entity.bornTick ?? serv.tickCount)) * 50 >= entity.deathTime) {
                entity.destroy();
                return;
            }
            else if (entity.pickupTime && (serv.tickCount - (entity.bornTick ?? serv.tickCount)) * 50 >= entity.pickupTime) {
                // Vanilla: player bounding box (0.6 x 1.8 x 0.6) expanded by (1, 0.5, 1) intersects the item box (0.25^3).
                const players = serv.getNearby({
                    world: entity.world,
                    position: entity.position,
                    radius: 3
                });
                const collector = players.find((player) => {
                    const dx = Math.abs(entity.position.x - player.position.x);
                    const dz = Math.abs(entity.position.z - player.position.z);
                    const itemTop = entity.position.y + 0.25;
                    const itemBottom = entity.position.y;
                    return dx <= 1.425 && dz <= 1.425 &&
                        itemTop >= player.position.y - 0.5 &&
                        itemBottom <= player.position.y + 1.8 + 0.5;
                });
                if (collector) {
                    collector.collect(entity);
                }
            }
            // if (isPlayer(entity) && entity.isFake && !entity.size) {
            //   entity.size = new Vec3(0.6, 1.8, 0.6)
            //   entity.gravity = new Vec3(0, -20, 0)
            //   entity.friction = new Vec3(0.6, 0.6, 0.6)
            //   entity.terminalvelocity = new Vec3(27, 27, 27)
            // }
            // every half second (spread over the ticks by id) the clients get the absolute position of moving mobs and objects: clients that predict movement themselves drift (see sendAbsolute)
            if (entity.type !== 'player' && entity.velocity && (serv.tickCount + entity.id) % 10 === 0 && (!entity.onGround || entity.velocity.norm() > 0.01))
                entity.sendAbsolute();
            if (!entity.velocity || !entity.size || entity.customMotion)
                return;
            const { position, onGround } = await entity.calculatePhysics(delta);
            // sendPosition does nothing when neither the position nor onGround changed; an object that just landed has no velocity left but still has to be moved
            if (entity.type === 'mob' || entity.type === 'player' || entity.type === 'object')
                await entity.sendPosition(position, onGround);
        }))
            .finally(() => { ticking = false; })
            .catch((err) => setTimeout(() => { throw err; }, 0));
    });
};
exports.server = server;
const entity = function (entity) {
    entity.sendMetadata = (data) => {
        entity._writeOthersNearby('entity_metadata', {
            entityId: entity.id,
            metadata: data
        });
    };
    entity.setAndUpdateMetadata = (data) => {
        entity.metadata = data;
        entity.sendMetadata(data);
    };
};
exports.entity = entity;
