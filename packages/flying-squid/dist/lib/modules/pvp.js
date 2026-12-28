"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = exports.entity = exports.player = void 0;
const vec3_1 = require("vec3");
const chalk_1 = __importDefault(require("chalk"));
const mobs_1 = require("./mobs");
const user_error_1 = __importDefault(require("../user_error"));
const mobSounds_1 = require("../mobSounds");
const MAX_ATTACK_DISTANCE = 3; // Vanilla survival entity attack reach in blocks
const ATTACK_COOLDOWN_MS = 250; // legacy unused
const DEFAULT_KNOCKBACK = new vec3_1.Vec3(0, 0.4, 0); // Base vertical knockback
const KNOCKBACK_MULTIPLIER = 8; // Horizontal knockback scaling
const attackSpeed = (name) => {
    if (!name) return 4;
    const m = /^(wooden|golden|stone|iron|diamond|netherite)_(sword|axe|pickaxe|shovel|hoe)$/.exec(name);
    if (!m) return name === 'trident' ? 1.1 : name === 'mace' ? 0.6 : 4;
    const tier = { wooden: 0, golden: 0, stone: 1, iron: 2, diamond: 3, netherite: 4 }[m[1]];
    switch (m[2]) {
        case 'sword': return 1.6;
        case 'axe': return [0.8, 0.8, 0.9, 1.0, 1.0][tier];
        case 'pickaxe': return 1.2;
        case 'shovel': return 1.0;
        case 'hoe': return [1.0, 2.0, 3.0, 4.0, 4.0][tier];
        default: return 4;
    }
};
const attackStrength = (player, heldName) => {
    const period = 20 / attackSpeed(heldName);
    const ticker = (player.attackStrengthTicker ?? 0) + 0.5;
    return Math.max(0, Math.min(1, ticker / period));
};
const player = function (player, serv) {
    let lastAttackTime = 0;
    function attackEntity(entityId) {
        const attackedEntity = serv.entities[entityId];
        if (!attackedEntity)
            return;
        const attackedPlayer = attackedEntity.type === 'player' ? attackedEntity : undefined;
        // mobs (zombies, blazes, the ender dragon, end crystals, ...) can be hit too
        const attackedMob = attackedEntity.type === 'mob' || attackedEntity.name === 'end_crystal' ? attackedEntity : undefined;
        if (!attackedPlayer && !attackedMob)
            return;
        if (attackedMob && (attackedMob.dead || attackedMob.health === undefined))
            return;
        if (attackedPlayer && (attackedPlayer.gameMode === 1 || attackedPlayer.gameMode === 3 || attackedPlayer.invincible))
            return;
        // Anti-cheat: Distance check (big entities like the dragon are measured from their box, not their centre)
        const distance = player.position.distanceTo(attackedEntity.position) - (attackedMob ? Math.max(attackedMob.size?.x ?? 0, attackedMob.size?.y ?? 0) / 2 : 0);
        if (distance > MAX_ATTACK_DISTANCE) {
            return; // Silently fail suspicious attacks
        }
        // Vanilla attack charge: damage scales with the attack cooldown, reset on every swing
        const heldName = player.inventory.slots[36 + player.heldItemSlot]?.name;
        const strength = attackStrength(player, heldName);
        player.attackStrengthTicker = 0;
        // Calculate knockback direction and strength
        const knockbackDir = attackedEntity.position.minus(player.position).normalize();
        const velocity = DEFAULT_KNOCKBACK.plus(knockbackDir.scaled(KNOCKBACK_MULTIPLIER));
        if (attackedMob) {
            // damage of the item in hand; a falling player hits critically when the attack is charged
            const critical = !player.onGround && player.gameMode !== 1 && strength > 0.9 && !player.isInWater;
            const base = (0, mobs_1.weaponDamage)(heldName);
            const damage = base * (0.2 + strength * strength * 0.8) * (critical ? 1.5 : 1);
            player.behavior('attack', { attackedEntity, velocity, damage }, (o) => {
                player.wearHeldItem('attack');
                attackedMob.attackedBy?.(player, o.damage ?? damage);
                serv.hurt(attackedMob, o.damage ?? damage, { source: player, from: player.position, knockback: 5 });
            });
            return;
        }
        const critical = !player.onGround && player.gameMode !== 1 && strength > 0.9 && !player.isInWater;
        player.behavior('attack', {
            attackedEntity,
            velocity,
            damage: (0, mobs_1.weaponDamage)(heldName) * (0.2 + strength * strength * 0.8) * (critical ? 1.5 : 1)
        }, (o) => {
            player.wearHeldItem('attack');
            return serv.hurt(attackedEntity, o.damage, { source: player, from: player.position, knockback: 5 });
        });
    }
    player._client.on('use_entity', ({ mouse, target } = {}) => {
        if (!serv.entities[target]) {
            let dragon = target - 1;
            while (dragon >= target - 7 && !serv.entities[dragon]) {
                dragon--;
            }
            if (serv.entities[dragon] && serv.entities[dragon].entityType === 63) {
                target = dragon;
            }
        }
        if (mouse === 1) {
            attackEntity(target);
        }
    });
};
exports.player = player;
const entity = function (entity, serv) {
    entity.invincible = false;
    entity.takeDamage = ({ sound, damage = 1, velocity = new vec3_1.Vec3(0, 0, 0), maxVelocity = new vec3_1.Vec3(4, 4, 4), animation = true, source }) => {
        if (entity.invincible)
            return;
        entity.updateHealth(entity.health - damage);
        // (1.8 has no resource sounds, its clients get the old name)
        const hitSound = entity.type === 'player' || !entity.name || !serv.supportFeature('playsoundUsesResourceLocation')
            ? 'game.player.hurt'
            : (0, mobSounds_1.mobSound)(entity.name, entity.health <= 0 ? 'death' : 'hurt', serv.mcData.soundsByName);
        serv.playSound(sound ?? hitSound, entity.world, entity.position);
        // Track last damage time for anti-cheat movement checks
        if (entity.type === 'player') {
            entity.lastDamageTime = serv.tickCount;
        }
        entity.sendVelocity(velocity, maxVelocity);
        if (entity.health <= 0) {
            if (animation) {
                entity._writeOthers('entity_status', {
                    entityId: entity.id,
                    entityStatus: 3
                });
            }
            // mobs play their death animation, drop their loot and are removed a moment later (`die` in mobs.ts)
            if (entity.type !== 'player') {
                if (entity.die)
                    entity.die(source);
                else
                    delete serv.entities[entity.id];
            }
        }
        else if (animation) {
            entity._writeOthers('animation', {
                entityId: entity.id,
                animation: 1
            });
        }
    };
    entity.kill = (options = {}) => {
        entity.takeDamage({ damage: entity.health, ...options });
    };
    if (entity.type !== 'player') {
        entity.updateHealth = (health) => {
            entity.health = health;
            const healthKey = serv.mcData.entitiesByName?.[entity.name]?.metadataKeys?.indexOf('health') ?? -1;
            if (healthKey >= 0 && Array.isArray(entity.metadata)) {
                const next = entity.metadata.filter(m => m.key !== healthKey);
                next.push({ key: healthKey, type: 'float', value: health });
                entity.metadata = next;
                entity._writeOthersNearby?.('entity_metadata', { entityId: entity.id, metadata: entity.metadata });
            }
        };
    }
};
exports.entity = entity;
const server = function (serv) {
    serv.on('tick', () => {
        for (const player of serv.players) {
            player.attackStrengthTicker = (player.attackStrengthTicker ?? 0) + 1;
        }
    });
    serv.commands.add({
        base: 'kill',
        info: 'Kill entities',
        usage: '/kill <selector>|<player>',
        tab: ['selector'],
        op: true,
        parse(str) {
            return str || false;
        },
        action(sel, ctx) {
            if (sel !== '') {
                if (serv.getPlayer(sel) !== null) {
                    serv.getPlayer(sel).kill();
                    serv.info(`Killed ${chalk_1.default.bold(sel)}`);
                }
                else {
                    const arr = serv.selectorString(sel);
                    if (arr.length === 0)
                        throw new user_error_1.default('Could not find player');
                    arr.forEach(entity => {
                        entity.kill();
                        serv.info(`Killed ${chalk_1.default.bold(entity.type === 'player' ? entity.username : entity.name ?? '<unknown>')}`);
                    });
                }
            }
            else {
                if (ctx.player)
                    ctx.player.kill();
                else
                    serv.err('Can\'t kill console');
            }
        }
    });
    serv.commands.add({
        base: 'damage',
        info: 'Applies damage to the specified entities',
        usage: '/damage <target> <amount> [damageType]',
        tab: ['player', 'number'],
        op: true,
        parse(string, ctx) {
            const parts = string.trim().split(/\s+/);
            if (parts.length < 2 || parts[0] === '')
                return false;
            const amount = Number(parts[1]);
            if (!Number.isFinite(amount) || amount < 0)
                throw new user_error_1.default('Invalid amount');
            return { target: parts[0], amount, type: (parts[2] ?? 'generic').replace(/^minecraft:/, '') };
        },
        action({ target, amount, type }, ctx) {
            const entities = serv.selectorString(target, ctx.player?.position, ctx.player?.world, true, ctx.player?.id);
            if (!entities.length)
                throw new user_error_1.default(`No entities were found to damage`);
            // Vanilla 1.21.4 damage_type/bypasses_armor tag.
            const bypassTypes = new Set(['on_fire', 'in_wall', 'cramming', 'drown', 'fly_into_wall', 'generic', 'wither', 'dragon_breath', 'starve', 'fall', 'ender_pearl', 'freeze', 'stalagmite', 'magic', 'indirect_magic', 'out_of_world', 'generic_kill', 'sonic_boom', 'outside_border']);
            for (const entity of entities)
                serv.hurt(entity, amount, { bypassArmor: bypassTypes.has(type), knockback: 0, source: type });
        },
    });
};
exports.server = server;
