"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entity = exports.player = void 0;
const entityPackets_1 = require("../entityPackets");
const vec3_1 = require("vec3");
const player = function (player) {
    const refreshWaterState = (position) => {
        const isWater = (block) => {
            if (!block)
                return false;
            if (block.name === 'water')
                return true;
            try {
                return block.getProperties?.().waterlogged === true;
            }
            catch {
                return false;
            }
        };
        const positions = [
            position.clone().floored(),
            new vec3_1.Vec3(position.x, Math.floor(position.y + 1.62), position.z).floored()
        ];
        player.inWater = player.isInWater = positions.some((position) => {
            const column = player.world.getLoadedColumnAt?.(position);
            if (!column)
                return false;
            try {
                return isWater(column.getBlock(new vec3_1.Vec3(position.x & 15, position.y, position.z & 15)));
            }
            catch {
                return false;
            }
        });
    };
    // 1.21.4 clientbound movement packets use a MovementFlags bitfield instead of a plain onGround boolean.
    const groundFrom = (onGround, flags) => {
        if (typeof onGround === 'boolean')
            return onGround;
        if (typeof flags === 'number')
            return (flags & 1) !== 0;
        if (flags && typeof flags === 'object')
            return !!flags.onGround;
        return false;
    };
    player._client.on('look', ({ yaw, pitch, onGround, flags } = {}) => {
        receivedLook(yaw, pitch, groundFrom(onGround, flags));
    });
    // float (degrees) --> byte (1/256 "degrees")
    function convFromClient(f) {
        let b = Math.floor((f % 360) * 256 / 360);
        if (b < -128)
            b += 256;
        else if (b > 127)
            b -= 256;
        return b;
    }
    // byte (1/256 "degrees") --> float (degrees)
    function convToClient(b) {
        let f = (b * 360 / 256);
        if (f < 0)
            f += 360;
        return f;
    }
    function receivedLook(yaw, pitch, onGround) {
        player.behavior('look', {
            yaw,
            pitch,
            onGround
        }, () => {
            const convYaw = convFromClient(yaw);
            const convPitch = convFromClient(pitch);
            player.onGround = onGround;
            if (convYaw === player.yaw && convPitch === player.pitch)
                return;
            player._writeOthersNearby('entity_look', {
                entityId: player.id,
                yaw: convYaw,
                pitch: convPitch,
                onGround
            });
            player.yaw = convYaw;
            player.pitch = convPitch;
            player._writeOthersNearby('entity_head_rotation', {
                entityId: player.id,
                headYaw: convYaw
            });
        }, () => {
            player.sendSelfPosition();
        });
    }
    const receivedPosition = (position, onGround) => {
        refreshWaterState(position);
        // The client is exactly where a teleport put it. Nothing moves then and nothing would check it off (move_cancel in safeZones.ts): its next step was taken back
        if (player.validateNextPosition && player.position.equals(position) && player.onGround === onGround)
            player.validateNextPosition = undefined;
        return player.sendPosition(position, onGround);
    };
    player._client.on('position', ({ x, y, z, onGround, flags } = {}) => {
        receivedPosition(new vec3_1.Vec3(x, y, z), groundFrom(onGround, flags));
    });
    player._client.on('position_look', ({ x, y, z, onGround, flags, yaw, pitch } = {}) => {
        const ground = groundFrom(onGround, flags);
        receivedPosition(new vec3_1.Vec3(x, y, z), ground);
        receivedLook(yaw, pitch, ground);
    });
    player.lastTeleportId ??= 0;
    player.sendSelfPosition = (sendChunks = true) => {
        // double position in all versions
        player._client.write('position', {
            x: player.position.x,
            y: player.position.y,
            z: player.position.z,
            yaw: convToClient(player.yaw),
            pitch: convToClient(player.pitch),
            flags: 0x00,
            teleportId: ++player.lastTeleportId
        });
        if (sendChunks)
            player.sendChunkWhenMove();
    };
    player.teleport = async (position) => {
        const notCancelled = await player.sendPosition(position, false, true);
        if (!notCancelled)
            return;
        player.sendSelfPosition();
        player.pendingTeleport = {
            position: position.clone(),
            teleportId: player.lastTeleportId
        };
    };
    player.onPacket('teleport_confirm', ({ teleportId }) => {
        if (!player.lastTeleportId)
            return;
        if (teleportId === player.lastTeleportId && player.pendingTeleport) {
            // validate the position
            player.validateNextPosition = player.pendingTeleport.position;
            player.pendingTeleport = undefined;
        }
        else {
            // console.log('Invalid teleport confirm packet received', player.pendingTeleport, 'received:', teleportId)
        }
    });
    player.sendAbilities = () => {
        const isInvulnerable = player.gameMode === 1 || player.gameMode === 3; // Creative or Spectator
        const canFly = player.gameMode === 1 || player.gameMode === 3;
        const isFlying = player.flying && canFly;
        const canInstantlyBuild = player.gameMode === 1; // Creative mode
        // Flags:
        // 0x1 = Invulnerable
        // 0x2 = Flying
        // 0x4 = Allow Flying
        // 0x8 = Creative Mode (Instant Break)
        const f = (+isInvulnerable * 1) + (+isFlying * 2) + (+canFly * 4) + (+canInstantlyBuild * 8);
        // const walkingSpeed = 0.2 * (1 + (player.effects[1] !== null ? (player.effects[1].amplifier + 1) : 0) * 0.2)
        const flyingSpeed = 0.05000000074505806; // todo calculate instead
        const walkingSpeed = 0.10000000149011612; // todo use actual abilities from level.dat
        player.writePacket('abilities', {
            flags: f,
            walkingSpeed,
            flyingSpeed
        });
    };
};
exports.player = player;
const entity = function (entity, serv) {
    entity.sendPosition = async (position, onGround, teleport = false) => {
        if (typeof position === 'undefined')
            throw new Error('position is undefined');
        if (entity.position.equals(position) && entity.onGround === onGround)
            return true;
        let cancelled = false;
        await entity.behavior('move', {
            position,
            onGround,
            teleport
        }, ({ position, onGround }) => {
            // known position is very important because the diff (/delta) send to players is floored hence is not precise enough
            // storing the known position allows to compensate next time a diff is sent
            // without the known position, the error accumulate fast and player position is incorrect from the point of view
            // of other players
            entity.knownPosition = entity.knownPosition === undefined ? entity.position : entity.knownPosition;
            const diff = position.minus(entity.knownPosition);
            let maxDelta = 0;
            if (serv.supportFeature('fixedPointDelta')) {
                maxDelta = 3;
            }
            else if (serv.supportFeature('fixedPointDelta128')) {
                maxDelta = 7;
            }
            if (diff.abs().x > maxDelta || diff.abs().y > maxDelta || diff.abs().z > maxDelta) {
                let entityPosition;
                if (serv.supportFeature('fixedPointPosition')) {
                    entityPosition = position.scaled(32).floored();
                }
                else if (serv.supportFeature('doublePosition')) {
                    entityPosition = position;
                }
                entity._writeOthersNearby('entity_teleport', {
                    entityId: entity.id,
                    x: entityPosition.x,
                    y: entityPosition.y,
                    z: entityPosition.z,
                    ...(0, entityPackets_1.teleportAngles)(serv, entity),
                    onGround
                });
                entity.knownPosition = position;
            }
            else if (diff.distanceTo(new vec3_1.Vec3(0, 0, 0)) !== 0) {
                let delta;
                if (serv.supportFeature('fixedPointDelta')) {
                    delta = diff.scaled(32).floored();
                    entity.knownPosition = entity.knownPosition.plus(delta.scaled(1 / 32));
                }
                else if (serv.supportFeature('fixedPointDelta128')) {
                    delta = diff.scaled(32).scaled(128).floored();
                    entity.knownPosition = entity.knownPosition.plus(delta.scaled(1 / 32 / 128));
                }
                entity._writeOthersNearby('rel_entity_move', {
                    entityId: entity.id,
                    dX: delta.x,
                    dY: delta.y,
                    dZ: delta.z,
                    onGround
                });
            }
            entity.position = position;
            entity.onGround = onGround;
        }, () => {
            cancelled = true;
            if (entity.type === 'player')
                entity.sendSelfPosition();
        });
        return !cancelled;
    };
    /**
     * Absolute position for the clients nearby. Moves are sent as small deltas against the position the client has; a client that predicts movement itself (mineflayer's entity
     * physics: gravity, water) drifts away from the server over time. An absolute position now and then (see entities.ts) puts every entity back where the server has it.
     */
    entity.sendAbsolute = () => {
        let entityPosition;
        if (serv.supportFeature('fixedPointPosition'))
            entityPosition = entity.position.scaled(32).floored();
        else
            entityPosition = entity.position;
        entity._writeOthersNearby('entity_teleport', {
            entityId: entity.id,
            x: entityPosition.x,
            y: entityPosition.y,
            z: entityPosition.z,
            ...(0, entityPackets_1.teleportAngles)(serv, entity),
            onGround: !!entity.onGround
        });
        entity.knownPosition = entity.position.clone();
    };
    entity.teleport = (pos) => {
        entity.sendPosition(pos, false, true);
    };
};
exports.entity = entity;
