"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.entity = exports.server = void 0;
const mc_bridge_1 = require("mc-bridge");
const server = function (serv, options) {
    serv.bridge = new mc_bridge_1.ServerPacketBridger(options.version, (packetName, data) => {
        serv._writeAll(packetName, data);
    });
    serv.toClientPacketProcessors ??= {};
    serv._server.on('connection', (client) => {
        const oldWrite = client.write.bind(client);
        client.write = (packetName, packetFields) => {
            for (const processor of [
                ...(serv.toClientPacketProcessors[packetName] ?? []),
                ...(serv.toClientPacketProcessors['*'] ?? [])
            ]) {
                packetFields = processor(packetFields, packetName) ?? packetFields;
                if (packetFields === false)
                    return;
            }
            return oldWrite(packetName, packetFields);
        };
    });
    serv.addToClientPacketProcessor = (packet, processor) => {
        serv.toClientPacketProcessors[packet ?? '*'] ??= [];
        serv.toClientPacketProcessors[packet ?? '*'].push(processor);
    };
    serv._writeAll = (packetName, packetFields) => serv.players.forEach((player) => player.writePacket(packetName, packetFields));
    serv._writeArray = (packetName, packetFields, players) => players.forEach((player) => player.writePacket(packetName, packetFields));
    serv._writeNearby = (packetName, packetFields, loc) => serv._writeArray(packetName, packetFields, serv.getNearby(loc));
    serv.getNearby = ({ world, position, radius = (options['view-distance'] ?? 8) * 16 }) => serv.players.filter(player => player.world === world &&
        player.position.distanceTo(position) <= radius);
    serv.getNearbyEntities = ({ world, position, radius = 8 * 16 }) => Object.keys(serv.entities)
        .map(eId => serv.entities[eId])
        .filter(entity => entity.ready &&
        entity.world === world &&
        entity.position.distanceTo(position) <= radius);
};
exports.server = server;
const entity = function (entity, serv) {
    entity.getNearby = () => serv
        .getNearbyEntities({
        world: entity.world,
        position: entity.position,
        radius: entity.viewDistance
    })
        .filter((e) => e !== entity);
    entity.getOtherPlayers = () => serv.players.filter((p) => p !== entity);
    entity.getOthers = () => Object.fromEntries(Object.entries(serv.entities).filter(([id]) => id !== entity.id && serv.entities[id].ready));
    entity.getNearbyPlayers = (radius = entity.viewDistance) => entity.getNearby()
        .filter((e) => e.type === 'player' && entity.position.distanceTo(entity.position) <= radius);
    entity.nearbyPlayers = (radius = entity.viewDistance) => entity.nearbyEntities
        .filter(e => e.type === 'player' && entity.position.distanceTo(entity.position) <= radius);
    entity._writeOthers = (packetName, packetFields) => serv._writeArray(packetName, packetFields, entity.getOtherPlayers());
    entity._writeOthersNearby = (packetName, packetFields) => serv._writeArray(packetName, packetFields, entity.getNearbyPlayers());
    entity._writeNearby = (packetName, packetFields) => serv._writeArray(packetName, packetFields, [...entity.getNearbyPlayers(), ...entity.type === 'player' ? [entity] : []]);
};
exports.entity = entity;
const player = function (player, serv) {
    player.writePacket = (packetName, data) => {
        if (!serv.mcData.protocol.play.toClient.types[`packet_${packetName}`])
            return;
        try {
            player._client.write(packetName, data);
        }
        catch (err) {
            serv.emit('error', err, { type: 'toPlayerPacket', name: packetName, data, player: player });
        }
    };
    player.onPacket = (packetName, callback) => {
        player._client.on(packetName, callback);
        return () => {
            player._client.off(packetName, callback);
        };
    };
    player.bridge = new mc_bridge_1.ServerPacketBridger(serv.mcData.version.minecraftVersion, (packetName, data) => {
        player.writePacket(packetName, data);
    });
};
exports.player = player;
