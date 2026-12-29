"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.entity = exports.player = exports.server = void 0;
const uuid_1345_1 = __importDefault(require("uuid-1345"));
const utils_1 = require("../utils");
const vec3_1 = require("vec3");
const user_error_1 = __importDefault(require("../user_error"));
const timerManager_1 = require("../utils/timerManager");
const server = function (serv, options) {
    const version = options.version;
    const Entity = require('prismarine-entity')(version);
    const mcData = serv.mcData;
    const mobsById = mcData.mobs;
    const objectsById = mcData.objects;
    const entitiesById = mcData.entities;
    const livingEntityTypes = new Set(['mob', 'hostile', 'animal', 'ambient', 'passive', 'water_creature', 'living']);
    serv.initEntity = (type, entityType, world, position) => {
        if (Object.keys(serv.entities).length > options['max-entities']) {
            throw new Error('Too many mobs !');
        }
        serv.entityMaxId++;
        const entity = new Entity(serv.entityMaxId);
        // Add ready state management
        entity.ready = false;
        let resolveReady;
        entity.onReady = new Promise(resolve => {
            resolveReady = resolve;
        });
        entity.makeReady = () => {
            if (!entity.ready) {
                entity.ready = true;
                resolveReady();
            }
        };
        // Add timer manager
        entity.timerManager = new timerManager_1.TimerManager();
        serv.cleanupFunctions.push(() => entity.timerManager.cleanup());
        entity.setInterval = (callback, ms) => {
            return entity.timerManager.setInterval(callback, ms);
        };
        entity.clearInterval = (interval) => {
            entity.timerManager.clearInterval(interval);
        };
        entity.setTimeout = (callback, ms) => {
            return entity.timerManager.setTimeout(callback, ms);
        };
        for (const plugin of Object.values({ ...serv.modules, ...serv.plugins }))
            plugin.entity?.(entity, serv, options);
        entity.initEntity(type, entityType, world, position);
        // For non-player entities, resolve immediately for now
        if (type !== 'player') {
            entity.makeReady();
        }
        serv.emit('newEntity', entity);
        return entity;
    };
    serv.spawnObject = (type, world, position, { pitch = 0, yaw = 0, velocity = new vec3_1.Vec3(0, 0, 0), data = 1, itemId, itemDamage = 0, itemCount = 1, item, pickupTime = undefined, deathTime = undefined }) => {
        const object = serv.initEntity('object', type, world, position);
        object.uuid = uuid_1345_1.default.v4();
        // TODO: don't use objectsById, it doesn't exist
        object.name = (objectsById[type] || entitiesById[type] || {}).name || 'unknown';
        object.data = data;
        object.velocity = velocity;
        object.pitch = pitch;
        object.yaw = yaw;
        object.gravity = new vec3_1.Vec3(0, -20, 0);
        object.terminalvelocity = new vec3_1.Vec3(27, 27, 27);
        object.friction = new vec3_1.Vec3(15, 0, 15);
        object.size = new vec3_1.Vec3(0.25, 0.25, 0.25); // Hardcoded, will be dependent on type!
        object.deathTime = deathTime;
        object.pickupTime = pickupTime;
        object.bornTick = serv.tickCount;
        object.itemId = itemId;
        object.itemDamage = itemDamage;
        object.itemCount = itemCount;
        const Item = serv.PrismarineItem;
        if (itemId !== undefined) {
            object.droppedItem = item ? Item.fromNotch(Item.toNotch(item)) : new Item(itemId, itemCount, itemDamage);
            object.droppedItem.count = itemCount;
        }
        if (mcData.version['>=']('1.20.5')) {
            const key = mcData.entitiesByName.item.metadataKeys.indexOf('item');
            object.metadata = object.droppedItem ? [{ key, type: 'item_stack', value: Item.toNotch(object.droppedItem) }] : [];
        }
        else {
            object.metadata = [
                { key: 0, type: 0, value: 0 },
                { key: 1, type: 1, value: 300 },
                { key: 2, type: 5 },
                { key: 3, type: 7, value: false },
                { key: 4, type: 7, value: false }
            ];
            let key = 5;
            if (mcData.version['>=']('1.10')) {
                object.metadata.push({ key, type: 7, value: false });
                ++key;
                if (mcData.version['>=']('1.14')) {
                    object.metadata.push({ key, type: 18, value: 0 });
                    ++key;
                }
            }
            object.metadata.push({
                key,
                type: 6,
                value: {
                    present: true,
                    itemId,
                    itemCount
                }
            });
        }
        object.updateAndSpawn();
        return object;
    };
    serv.spawnMob = (type, world, position, { pitch = 0, yaw = 0, headPitch = 0, velocity = new vec3_1.Vec3(0, 0, 0), metadata = [] } = {}) => {
        const mob = serv.initEntity('mob', type, world, position);
        mob.uuid = uuid_1345_1.default.v4();
        mob.name = (mobsById[type] || entitiesById[type] || {}).name || 'unknown';
        mob.velocity = velocity;
        mob.pitch = pitch;
        mob.headPitch = headPitch;
        mob.yaw = yaw;
        mob.gravity = new vec3_1.Vec3(0, -20, 0);
        mob.terminalvelocity = new vec3_1.Vec3(27, 27, 27);
        mob.friction = new vec3_1.Vec3(15, 0, 15);
        mob.size = new vec3_1.Vec3(0.75, 1.75, 0.75);
        mob.health = 20;
        mob.metadata = metadata;
        // 1.20.5+: living entities carry their health in named metadata (key 9 on 1.21.4)
        if (mcData.version['>=']('1.20.5')) {
            const healthKey = (entitiesById[type] ?? serv.mcData.entities?.[type])?.metadataKeys?.indexOf('health') ?? -1;
            if (healthKey >= 0 && !mob.metadata.some(m => m.key === healthKey)) {
                mob.metadata = [...mob.metadata, { key: healthKey, type: 'float', value: mob.health }];
            }
        }
        mob.updateAndSpawn();
        return mob;
    };
    serv.destroyEntity = entity => {
        entity._writeOthersNearby('entity_destroy', {
            entityIds: [entity.id]
        });
        delete serv.entities[entity.id];
    };
    const entitiesByName = serv.mcData.entitiesByName;
    serv.commands.add({
        base: 'summon',
        info: 'Summon an entity',
        usage: '/summon <entity_name> [x y z] [nbt]',
        onlyPlayer: true,
        tab: ['entity'],
        op: true,
        parse(str) {
            const args = str.trim().split(/\s+/);
            if (!args[0])
                return false;
            if (args.length !== 1 && args.length < 4)
                return false;
            const rest = args.slice(4).join(' ');
            return { name: args[0], coords: args.length >= 4 ? args.slice(1, 4) : null, nbt: rest };
        },
        action({ name, coords, nbt }, ctx) {
            if (Object.keys(serv.entities).length > options['max-entities']) {
                throw new user_error_1.default('Too many mobs !');
            }
            const entity = entitiesByName[(0, utils_1.skipMcPrefix)(name)];
            if (!entity) {
                return 'No entity named ' + name;
            }
            let position = ctx.player.position.clone();
            if (coords) {
                const parseAxis = (raw, base, centerInteger) => {
                    if (raw.startsWith('~')) {
                        const rest = raw.slice(1);
                        return base + (rest === '' ? 0 : parseFloat(rest));
                    }
                    const value = parseFloat(raw);
                    if (!Number.isFinite(value))
                        throw new user_error_1.default('Invalid position');
                    if (centerInteger && raw.indexOf('.') === -1)
                        return Math.floor(value) + 0.5;
                    return value;
                };
                position = new vec3_1.Vec3(
                    parseAxis(coords[0], ctx.player.position.x, true),
                    parseAxis(coords[1], ctx.player.position.y, false),
                    parseAxis(coords[2], ctx.player.position.z, true)
                );
            }
            if (livingEntityTypes.has(entity.type)) {
                const mob = serv.spawnMob(entity.id, ctx.player.world, position);
                if (mob && /NoAI\s*:\s*(1b|true)/i.test(nbt || ''))
                    mob.ai = undefined;
            }
            else {
                serv.spawnObject(entity.id, ctx.player.world, position);
            }
        }
    });
    serv.commands.add({
        base: 'summonMany',
        info: 'Summon many entities',
        usage: '/summonMany <number> <entity_name>',
        tab: ['number', 'entity'],
        onlyPlayer: true,
        op: true,
        parse(str) {
            const args = str.split(' ');
            if (args.length !== 2) {
                return false;
            }
            return { number: +args[0], name: args[1] };
        },
        action({ number, name }, ctx) {
            if (Object.keys(serv.entities).length > options['max-entities'] - number) {
                throw new user_error_1.default('Too many mobs !');
            }
            const entity = entitiesByName[(0, utils_1.skipMcPrefix)(name)];
            if (!entity) {
                return 'No entity named ' + name;
            }
            const s = Math.floor(Math.sqrt(number));
            for (let i = 0; i < number; i++) {
                if (livingEntityTypes.has(entity.type)) {
                    serv.spawnMob(entity.id, ctx.player.world, ctx.player.position.offset(Math.floor(i / s * 10), 0, i % s * 10), {
                        velocity: new vec3_1.Vec3((serv.randFloat() - 0.5) * 10, serv.randFloat() * 10 + 10, (serv.randFloat() - 0.5) * 10)
                    });
                }
                else {
                    serv.spawnObject(entity.id, ctx.player.world, ctx.player.position.offset(Math.floor(i / s * 10), 0, i % s * 10), {
                        velocity: new vec3_1.Vec3((serv.randFloat() - 0.5) * 10, serv.randFloat() * 10 + 10, (serv.randFloat() - 0.5) * 10)
                    });
                }
            }
        }
    });
    serv.commands.add({
        base: 'pile',
        info: 'make a pile of entities',
        usage: '/pile <entities types>',
        tab: ['entity', 'entity', 'entity', 'entity', 'entity', 'entity'],
        onlyPlayer: true,
        op: true,
        parse(str) {
            const args = str.split(' ');
            if (args.length === 0) {
                return false;
            }
            return args
                .map(name => entitiesByName[name])
                .filter(entity => !!entity);
        },
        action(entityTypes, ctx) {
            if (Object.keys(serv.entities).length > options['max-entities'] - entityTypes.length) {
                throw new user_error_1.default('Too many mobs !');
            }
            entityTypes.map(entity => {
                if (livingEntityTypes.has(entity.type)) {
                    return serv.spawnMob(entity.id, ctx.player.world, ctx.player.position, {
                        velocity: new vec3_1.Vec3((serv.randFloat() - 0.5) * 10, serv.randFloat() * 10 + 10, (serv.randFloat() - 0.5) * 10)
                    });
                }
                else {
                    return serv.spawnObject(entity.id, ctx.player.world, ctx.player.position, {
                        velocity: new vec3_1.Vec3((serv.randFloat() - 0.5) * 10, serv.randFloat() * 10 + 10, (serv.randFloat() - 0.5) * 10)
                    });
                }
            })
                .reduce((prec, entity) => {
                if (prec !== null) {
                    prec.attach(entity);
                }
                return entity;
            }, null);
        }
    });
    serv.commands.add({
        base: 'attach',
        info: 'attach an entity on an other entity',
        usage: '/attach <carrier> <attached>',
        tab: ['selector', 'selector'],
        op: true,
        parse(str, ctx) {
            const args = str.split(' ');
            if (args.length !== 2) {
                return false;
            }
            const carrier = ctx.player ? ctx.player.selectorString(args[0]) : serv.selectorString(args[0]);
            if (carrier.length === 0)
                throw new user_error_1.default('one carrier');
            const attached = ctx.player ? ctx.player.selectorString(args[1]) : serv.selectorString(args[1]);
            if (attached.length === 0)
                throw new user_error_1.default('one attached');
            return { carrier: carrier[0], attached: attached[0] };
        },
        action({ carrier, attached }) {
            carrier.attach(attached);
        }
    });
};
exports.server = server;
const player = function (player, serv, options) {
    const version = options.version;
    const Item = require('prismarine-item')(version);
    player.spawnEntity = entity => {
        player._client.write(entity.spawnPacketName, entity.getSpawnPacket());
        if (serv.mcData.version['>=']('1.20.5')) {
            if (entity.metadata?.length)
                player._client.write('entity_metadata', { entityId: entity.id, metadata: entity.metadata });
        }
        else if (serv.supportFeature('entityMetadataSentSeparately')) {
            entity.sendMetadata(entity.metadata);
        }
        if (typeof entity.itemId !== 'undefined' && serv.mcData.version['<']('1.20.5')) {
            if (serv.supportFeature('theFlattening')) {
                entity.sendMetadata([{
                        key: 6,
                        type: 6,
                        value: {
                            present: true,
                            itemId: entity.itemId,
                            itemCount: entity.itemCount
                        }
                    }]);
            }
            else {
                entity.sendMetadata([{
                        key: 10,
                        type: 5,
                        value: {
                            blockId: entity.itemId,
                            itemDamage: entity.itemDamage,
                            itemCount: entity.itemCount
                        }
                    }]);
            }
        }
        if (serv.supportFeature('allEntityEquipmentInOne')) {
            const equipments = [];
            entity.equipment.forEach((equipment, slot) => {
                if (equipment !== undefined) {
                    equipments.push({
                        slot,
                        item: Item.toNotch(equipment)
                    });
                }
            });
            if (equipments.length > 0) {
                player._client.write('entity_equipment', {
                    entityId: entity.id,
                    equipments
                });
            }
        }
        else {
            entity.equipment.forEach((equipment, slot) => {
                if (equipment !== undefined) {
                    player._client.write('entity_equipment', {
                        entityId: entity.id,
                        slot,
                        item: Item.toNotch(equipment)
                    });
                }
            });
        }
    };
};
exports.player = player;
const entity = function (entity, serv) {
    entity.initEntity = (type, entityType, world, position) => {
        entity.type = type;
        entity.spawnPacketName = '';
        entity.entityType = entityType;
        entity.world = world;
        entity.position = position;
        entity.lastPositionPlayersUpdated = entity.position.clone();
        entity.nearbyEntities = [];
        entity.viewDistance = 150;
        entity.score = {};
        entity.bornTick = serv.tickCount;
        serv.entities[entity.id] = entity;
        if (entity.type === 'player' && serv.mcData.version['>=']('1.20.2')) {
            entity.spawnPacketName = 'spawn_entity';
            entity.entityType = serv.mcData.entitiesByName.player.id;
        }
        else if (entity.type === 'player')
            entity.spawnPacketName = 'named_entity_spawn';
        else if (entity.type === 'object')
            entity.spawnPacketName = 'spawn_entity';
        else if (entity.type === 'mob') {
            if (serv.supportFeature('consolidatedEntitySpawnPacket'))
                entity.spawnPacketName = 'spawn_entity';
            else
                entity.spawnPacketName = 'spawn_entity_living';
        }
    };
    entity.getSpawnPacket = () => {
        let scaledVelocity = entity.velocity.scaled(8000 / 20); // from fixed-position/second to unit => 1/8000 blocks per tick
        if (serv.supportFeature('fixedPointPosition')) {
            scaledVelocity = scaledVelocity.scaled(1 / 32);
        }
        scaledVelocity = scaledVelocity.floored();
        let entityPosition;
        if (serv.supportFeature('fixedPointPosition')) {
            entityPosition = entity.position.scaled(32).floored();
        }
        else if (serv.supportFeature('doublePosition')) {
            entityPosition = entity.position;
        }
        // Convert degrees to byte format (-128 to 127) for protocol
        function convToProtocol(degrees) {
            // Normalize degrees to 0-360 range
            degrees = degrees % 360;
            if (degrees < 0)
                degrees += 360;
            // Convert to byte range (-128 to 127)
            let b = Math.floor(degrees * 256 / 360);
            if (b > 127)
                b -= 256;
            // Ensure we stay within protocol limits
            return Math.max(-128, Math.min(127, b));
        }
        return {
            entityId: entity.id,
            playerUUID: entity.uuid,
            entityUUID: entity.uuid,
            objectUUID: entity.uuid,
            type: entity.entityType,
            x: entityPosition.x,
            y: entityPosition.y,
            z: entityPosition.z,
            yaw: entity.type === 'player' ? entity.yaw : convToProtocol(entity.yaw),
            pitch: entity.type === 'player' ? entity.pitch : convToProtocol(entity.pitch),
            headPitch: convToProtocol(entity.headPitch ?? 0),
            currentItem: 0,
            objectData: entity.data ?? 0,
            velocity: scaledVelocity,
            velocityX: scaledVelocity.x,
            velocityY: scaledVelocity.y,
            velocityZ: scaledVelocity.z,
            metadata: entity.metadata
        };
    };
    const isPlayer = (arg) => arg.type === 'player';
    entity.updateAndSpawn = () => {
        const updatedEntities = entity.getNearby();
        const entitiesToAdd = updatedEntities.filter(e => entity.nearbyEntities.indexOf(e) === -1);
        const entitiesToRemove = entity.nearbyEntities.filter(e => updatedEntities.indexOf(e) === -1);
        if (isPlayer(entity)) {
            entity.despawnEntities(entitiesToRemove);
            entitiesToAdd.forEach(entity.spawnEntity);
        }
        entity.lastPositionPlayersUpdated = entity.position.clone();
        const playersToAdd = entitiesToAdd.filter(e => e.type === 'player');
        const playersToRemove = entitiesToRemove.filter(e => e.type === 'player');
        playersToRemove.forEach(p => p.despawnEntities([entity]));
        playersToRemove.forEach(p => { p.nearbyEntities = p.getNearby(); });
        playersToAdd.forEach(p => p.spawnEntity(entity));
        playersToAdd.forEach(p => { p.nearbyEntities = p.getNearby(); });
        entity.nearbyEntities = updatedEntities;
    };
    entity.on('move', () => {
        if (entity.position.distanceTo(entity.lastPositionPlayersUpdated) > 2) {
            entity.updateAndSpawn();
        }
    });
    entity.destroy = () => {
        serv.destroyEntity(entity);
    };
    entity.attach = (attachedEntity, leash = false) => {
        if (serv.supportFeature('attachStackEntity') || (serv.supportFeature('setPassengerStackEntity') && leash)) {
            const p = {
                entityId: attachedEntity.id,
                vehicleId: entity.id,
                leash
            };
            if (entity.type === 'player') {
                entity._client.write('attach_entity', p);
            }
            entity._writeOthersNearby('attach_entity', p);
        }
        if (serv.supportFeature('setPassengerStackEntity')) {
            const p = {
                entityId: entity.id,
                passengers: [attachedEntity.id]
            };
            if (entity.type === 'player') {
                entity._client.write('set_passengers', p);
            }
            entity._writeOthersNearby('set_passengers', p);
        }
    };
};
exports.entity = entity;
