"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entity = exports.server = exports.defOf = void 0;
exports.armorPoints = armorPoints;
exports.weaponDamage = weaponDamage;
const vec3_1 = require("vec3");
const MOB_DEFS = {
    zombie: { health: 20, armor: 2, ai: 'melee', speed: 3.2, damage: 3, aggro: 35, xp: 5, drops: [['rotten_flesh', 0, 2], ['iron_ingot', 1, 1, 0.025], ['carrot', 1, 1, 0.025], ['potato', 1, 1, 0.025]] },
    husk: { health: 20, armor: 2, ai: 'melee', speed: 3.2, damage: 3, aggro: 35, xp: 5, drops: [['rotten_flesh', 0, 2]] },
    drowned: { health: 20, armor: 2, ai: 'melee', speed: 3.2, damage: 3, aggro: 35, xp: 5, drops: [['rotten_flesh', 0, 2]] },
    zombie_villager: { health: 20, armor: 2, ai: 'melee', speed: 3.2, damage: 3, aggro: 35, xp: 5, drops: [['rotten_flesh', 0, 2]] },
    zombified_piglin: { health: 20, armor: 2, ai: 'neutral', speed: 4.5, damage: 5, aggro: 20, xp: 5, drops: [['rotten_flesh', 0, 1], ['gold_nugget', 0, 1], ['gold_ingot', 1, 1, 0.025]] },
    zombie_pigman: { health: 20, armor: 2, ai: 'neutral', speed: 4.5, damage: 5, aggro: 20, xp: 5, drops: [['rotten_flesh', 0, 1], ['gold_nugget', 0, 1]] },
    skeleton: { health: 20, ai: 'skeleton', speed: 3.2, damage: 3, aggro: 16, xp: 5, drops: [['bone', 0, 2], ['arrow', 0, 2]] },
    stray: { health: 20, ai: 'skeleton', speed: 3.2, damage: 3, aggro: 16, xp: 5, drops: [['bone', 0, 2], ['arrow', 0, 2]] },
    wither_skeleton: { health: 20, ai: 'melee', speed: 3.4, damage: 5, aggro: 16, xp: 5, drops: [['bone', 0, 2], ['coal', 0, 1, 0.33], ['wither_skeleton_skull', 1, 1, 0.025]], size: [0.7, 2.4] },
    spider: { health: 16, ai: 'melee', speed: 5.0, damage: 2, aggro: 16, xp: 5, drops: [['string', 0, 2], ['spider_eye', 1, 1, 0.33]] },
    cave_spider: { health: 12, ai: 'melee', speed: 5.0, damage: 2, aggro: 16, xp: 5, drops: [['string', 0, 2], ['spider_eye', 1, 1, 0.33]] },
    silverfish: { health: 8, ai: 'melee', speed: 4.5, damage: 1, aggro: 12, xp: 5 },
    creeper: { health: 20, ai: 'creeper', speed: 3.4, damage: 0, aggro: 16, xp: 5, drops: [['gunpowder', 0, 2]] },
    enderman: { health: 40, ai: 'neutral', speed: 6, damage: 7, aggro: 64, xp: 5, drops: [['ender_pearl', 0, 1]] },
    blaze: { health: 20, ai: 'blaze', speed: 3.5, damage: 5, aggro: 48, flies: true, xp: 10, drops: [['blaze_rod', 0, 1]] },
    ghast: { health: 10, ai: 'none', flies: true, xp: 5, drops: [['ghast_tear', 0, 1], ['gunpowder', 0, 2]] },
    magma_cube: { health: 16, ai: 'melee', speed: 3, damage: 4, aggro: 16, xp: 4, drops: [['magma_cream', 0, 1, 0.25]] },
    slime: { health: 16, ai: 'melee', speed: 3, damage: 2, aggro: 16, xp: 4, drops: [['slime_ball', 0, 2]] },
    witch: { health: 26, ai: 'melee', speed: 3.2, damage: 3, aggro: 16, xp: 5, drops: [['glass_bottle', 0, 2], ['redstone', 0, 2], ['stick', 0, 2], ['sugar', 0, 2]] },
    piglin: { health: 16, ai: 'neutral', speed: 4.5, damage: 5, aggro: 16, xp: 5, drops: [['gold_ingot', 0, 1, 0.1]] },
    piglin_brute: { health: 50, ai: 'melee', speed: 4.5, damage: 7, aggro: 24, xp: 20, drops: [['gold_ingot', 0, 1, 0.1]] },
    hoglin: { health: 40, ai: 'melee', speed: 5, damage: 6, aggro: 16, xp: 5, drops: [['porkchop', 2, 4], ['leather', 0, 1]] },
    cow: { health: 10, ai: 'wander', speed: 1.5, xp: 2, drops: [['leather', 0, 2], ['beef', 1, 3]] },
    mooshroom: { health: 10, ai: 'wander', speed: 1.5, xp: 2, drops: [['leather', 0, 2], ['beef', 1, 3]] },
    pig: { health: 10, ai: 'wander', speed: 1.5, xp: 2, drops: [['porkchop', 1, 3]] },
    sheep: { health: 8, ai: 'wander', speed: 1.5, xp: 2, drops: [['white_wool', 1, 1], ['mutton', 1, 2]] },
    chicken: { health: 4, ai: 'wander', speed: 1.5, xp: 2, drops: [['feather', 0, 2], ['chicken', 1, 1]] },
    rabbit: { health: 3, ai: 'wander', speed: 3, xp: 2, drops: [['rabbit_hide', 0, 1], ['rabbit', 0, 1]] },
    horse: { health: 22, ai: 'wander', speed: 2, xp: 2, drops: [['leather', 0, 2]] },
    villager: { health: 20, ai: 'wander', speed: 1.2, xp: 0 },
    wolf: { health: 8, ai: 'neutral', speed: 4.5, damage: 4, aggro: 8, xp: 2 },
    ender_dragon: { health: 200, ai: 'dragon', flies: true, xp: 0, size: [16, 8] },
    end_crystal: { health: 1, ai: 'none', xp: 0 }
};
/** names of older versions (1.8: `PigZombie`, `CaveSpider`, `EnderDragon`, ...) */
const norm = (name) => name.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
const ALIASES = { pigzombie: 'zombie_pigman', pig_zombie: 'zombie_pigman', ender_crystal: 'end_crystal', endercrystal: 'end_crystal', lavaslime: 'magma_cube', mushroom_cow: 'mooshroom', villager_golem: 'iron_golem' };
const defOf = (name) => {
    if (!name)
        return undefined;
    const n = norm(name);
    return MOB_DEFS[ALIASES[n] ?? n];
};
exports.defOf = defOf;
const ARMOR_POINTS = { leather: [1, 3, 2, 1], golden: [2, 5, 3, 1], gold: [2, 5, 3, 1], chainmail: [2, 5, 4, 1], iron: [2, 6, 5, 2], diamond: [3, 8, 6, 3], netherite: [3, 8, 6, 3], turtle: [2, 0, 0, 0] };
const ARMOR_TOUGHNESS = { diamond: [2, 2, 2, 2], netherite: [3, 3, 3, 3] };
const ARMOR_PARTS = ['helmet', 'chestplate', 'leggings', 'boots'];
/** armour points (half chestplates) of the armour a player wears: the sum over the four armour slots, 5..8 of the inventory window */
function armorPoints(player) {
    let total = 0;
    for (let slot = 5; slot <= 8; slot++) {
        const name = player.inventory?.slots[slot]?.name;
        const m = name && /^(.*)_(helmet|chestplate|leggings|boots)$/.exec(name);
        if (m)
            total += ARMOR_POINTS[m[1]]?.[ARMOR_PARTS.indexOf(m[2])] ?? 0;
    }
    return total;
}
function armorToughness(player) {
    let total = 0;
    for (let slot = 5; slot <= 8; slot++) {
        const name = player.inventory?.slots[slot]?.name;
        const m = name && /^(.*)_(helmet|chestplate|leggings|boots)$/.exec(name);
        if (m)
            total += ARMOR_TOUGHNESS[m[1]]?.[ARMOR_PARTS.indexOf(m[2])] ?? 0;
    }
    return total;
}
/** Minecraft 1.21 armour formula: armor - damage / (2 + toughness / 4), floored at armor / 5 and capped at 20. */
function applyArmor(damage, armor, toughness = 0) {
    if (armor <= 0)
        return damage;
    const effective = Math.min(20, Math.max(armor / 5, armor - damage / (2 + toughness / 4)));
    return damage * (1 - effective / 25);
}
/** half hearts of damage a player deals with the item in hand */
function weaponDamage(name) {
    if (!name)
        return 1;
    const m = /^(wooden|stone|golden|gold|iron|diamond|netherite)_(sword|axe|pickaxe|shovel|hoe)$/.exec(name);
    if (m) {
        const tier = { wooden: 0, golden: 0, gold: 0, stone: 1, iron: 2, diamond: 3, netherite: 4 }[m[1]];
        switch (m[2]) {
            case 'sword': return 4 + tier;
            case 'axe': return [7, 9, 9, 9, 10][tier];
            case 'pickaxe': return 2 + tier;
            case 'shovel': return 2.5 + tier;
            default: return 1;
        }
    }
    if (name === 'trident')
        return 9;
    return 1;
}
const rand = (serv, min, max) => serv.randInt ? serv.randInt(min, max) : min + Math.floor(Math.random() * (max - min + 1));
const server = function (serv, options) {
    const mcData = serv.mcData;
    const flat = serv.supportFeature('theFlattening');
    serv.mobDefs = MOB_DEFS;
    /** entity type id of the first name that exists in this version (`kind`: `object` / `mob` for 1.12 and older, where one name can exist twice) */
    serv.entityTypeId = (names, kind) => {
        for (const name of Array.isArray(names) ? names : [names]) {
            const want = norm(name.replace(/^minecraft:/, ''));
            for (const e of (mcData.entitiesArray ?? Object.values(mcData.entities))) {
                if (norm(e.name) !== want && norm(e.name) !== want.replace(/_/g, ''))
                    continue;
                if (kind && flat === false && e.type !== kind)
                    continue;
                return e.id;
            }
        }
        return undefined;
    };
    serv.dropItem = (world, position, name, count = 1, velocity) => {
        const item = mcData.itemsByName[name] ?? mcData.blocksByName[name];
        const entity = serv.entityTypeId(['item'], 'object');
        if (!item || entity === undefined || count <= 0)
            return undefined;
        return serv.spawnObject(entity, world, position.clone(), {
            velocity: velocity ?? new vec3_1.Vec3((serv.randFloat() - 0.5) * 3, 4 + serv.randFloat() * 2, (serv.randFloat() - 0.5) * 3),
            itemId: item.id,
            itemCount: count,
            pickupTime: 500,
            deathTime: 5 * 60 * 1000
        });
    };
    // ---------------------------------------------------------------- damage
    /** hurts a player or mob: armour, 0.5 s of damage immunity, knockback away from `from`. Returns false when nothing happened. */
    serv.hurt = (target, damage, { source, from, knockback = 6, maxDamage = Infinity, bypassArmor = false } = {}) => {
        if (!target || target.invincible || target.dead)
            return false;
        const now = serv.tickCount;
        const rawDamage = damage;
        if (target.lastHurt !== undefined && now - target.lastHurt < 10) {
            // vanilla: within the first half of the hurt cooldown only stronger hits land, for the difference
            if (rawDamage <= (target.lastHurtDamage ?? 0))
                return false;
            damage = rawDamage - (target.lastHurtDamage ?? 0);
        }
        if (target.type === 'player') {
            const p = target;
            if (p.gameMode === 1 || p.gameMode === 3 || !p.health || p.health <= 0)
                return false;
            if (!bypassArmor)
                damage = applyArmor(damage, armorPoints(p), armorToughness(p));
        }
        else if (!bypassArmor && target.type === 'mob') {
            const def = (0, exports.defOf)(target.name);
            if (def)
                damage = applyArmor(damage, def.armor ?? 0, def.armorToughness ?? 0);
        }
        damage = Math.min(damage, maxDamage);
        target.lastHurt = now;
        target.lastHurtDamage = rawDamage;
        const dir = from ? target.position.minus(from) : new vec3_1.Vec3(0, 0, 0);
        dir.y = 0;
        const len = dir.norm();
        const velocity = len > 0.01 ? new vec3_1.Vec3(dir.x / len * knockback, 5, dir.z / len * knockback) : new vec3_1.Vec3(0, knockback > 0 ? 3 : 0, 0);
        target.takeDamage({ damage, velocity, maxVelocity: new vec3_1.Vec3(12, 12, 12), animation: target.type === 'player', source });
        if (target.type !== 'player' && target.health > 0)
            target._writeOthersNearby('entity_status', { entityId: target.id, entityStatus: 2 });
        return true;
    };
    // ---------------------------------------------------------------- explosions
    serv.explode = async (world, pos, power, { breakBlocks = true, source, maxDamage = Infinity, fire = false } = {}) => {
        serv._writeNearby('explosion', { x: pos.x, y: pos.y, z: pos.z, radius: power, affectedBlockRecords: [], playerMotionX: 0, playerMotionY: 0, playerMotionZ: 0 }, { world, position: pos });
        const reach = power * 2;
        for (const e of Object.values(serv.entities)) {
            if (!e.ready || e.world !== world || e === source)
                continue;
            if (e.type !== 'player' && e.type !== 'mob')
                continue;
            const centre = e.position.offset(0, (e.size?.y ?? 1.8) / 2, 0);
            const dist = centre.distanceTo(pos);
            if (dist > reach)
                continue;
            const impact = 1 - dist / reach;
            const damage = Math.floor((impact * impact + impact) / 2 * 7 * reach + 1);
            serv.hurt(e, damage, { source, from: pos, knockback: 10 * impact + 2, maxDamage });
        }
        if (!breakBlocks)
            return;
        const r = Math.ceil(power);
        for (let dx = -r; dx <= r; dx++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dz = -r; dz <= r; dz++) {
                    if (dx * dx + dy * dy + dz * dz > power * power)
                        continue;
                    const p = new vec3_1.Vec3(Math.floor(pos.x) + dx, Math.floor(pos.y) + dy, Math.floor(pos.z) + dz);
                    const block = await world.getBlock(p);
                    if (!block || block.type === 0 || ['bedrock', 'obsidian', 'end_portal', 'end_portal_frame', 'barrier', 'command_block', 'water', 'lava', 'end_gateway', 'crying_obsidian', 'reinforced_deepslate'].includes(block.name))
                        continue;
                    await serv.setBlockType(world, p, 0);
                }
            }
        }
    };
    // ---------------------------------------------------------------- spawning: sizes, health, ai
    const applyDef = (mob) => {
        const def = (0, exports.defOf)(mob.name);
        if (!def)
            return;
        const info = mcData.entitiesArray?.find(e => e.id === mob.entityType);
        const w = info?.width ?? def.size?.[0] ?? 0.6;
        const h = info?.height ?? def.size?.[1] ?? 1.8;
        mob.size = new vec3_1.Vec3(w, h, w);
        mob.health = def.health;
        mob.maxHealth = def.health;
        mob.friction = new vec3_1.Vec3(15, 0, 15);
        if (def.flies) {
            mob.noGravity = true;
            mob.isFlyer = true;
        }
        if (def.ai !== 'none')
            mob.ai = { kind: def.ai, def, state: {} };
    };
    serv.once('asap', () => {
        const spawnMob = serv.spawnMob;
        serv.spawnMob = (...args) => {
            const mob = spawnMob(...args);
            applyDef(mob);
            // keep the client's health metadata in sync with the mob definition
            if (mob.metadata?.some(m => m.type === 'float')) {
                const healthKey = mcData.entitiesByName[mob.name]?.metadataKeys?.indexOf('health') ?? -1;
                if (healthKey >= 0) {
                    mob.metadata = [...mob.metadata.filter(m => m.key !== healthKey), { key: healthKey, type: 'float', value: mob.health }];
                    mob._writeOthersNearby?.('entity_metadata', { entityId: mob.id, metadata: mob.metadata });
                }
            }
            mob.yawDeg = mob.yaw ?? 0;
            serv.emit('mobSpawned', mob);
            return mob;
        };
    });
    const toByte = (deg) => { let b = Math.floor(((deg % 360) + 360) % 360 * 256 / 360); if (b > 127)
        b -= 256; return b; };
    /** turns a mob towards (dx, dz); the rotation packets are only sent when it changed noticeably */
    const face = (mob, dx, dz, force = false) => {
        if (Math.abs(dx) < 1e-3 && Math.abs(dz) < 1e-3)
            return;
        const yaw = Math.atan2(-dx, dz) * 180 / Math.PI;
        const last = mob.sentYaw;
        if (!force && last !== undefined && Math.abs(((yaw - last + 540) % 360) - 180) < 8)
            return;
        mob.sentYaw = yaw;
        mob.yawDeg = yaw;
        mob.yaw = yaw;
        mob._writeOthersNearby('entity_look', { entityId: mob.id, yaw: toByte(yaw), pitch: 0, onGround: !!mob.onGround });
        mob._writeOthersNearby('entity_head_rotation', { entityId: mob.id, headYaw: toByte(yaw) });
    };
    serv.faceTowards = face;
    // ---------------------------------------------------------------- death
    const startDeath = (mob, killer) => {
        if (mob.dead)
            return;
        mob.dead = true;
        mob.ai = undefined;
        mob.velocity = new vec3_1.Vec3(0, 0, 0);
        mob._writeOthersNearby('entity_status', { entityId: mob.id, entityStatus: 3 });
        const def = (0, exports.defOf)(mob.name);
        const lootingless = killer?.type === 'player';
        if (def?.drops && (lootingless || !killer)) {
            for (const [item, min, max, chance] of def.drops) {
                if (chance !== undefined && serv.randFloat() > chance)
                    continue;
                serv.dropItem(mob.world, mob.position.offset(0, 0.5, 0), item, rand(serv, min, max));
            }
        }
        if (def?.xp && killer?.type === 'player') {
            const p = killer;
            p.setXp(p.xp + def.xp);
        }
        serv.emit('mobDied', mob, killer);
        mob.deathTick = serv.tickCount + Math.round((mob.deathAnimationMs ?? 900) / 50);
    };
    serv.killMob = startDeath;
    // ---------------------------------------------------------------- ai
    const targetsOf = (mob, range) => serv.players.filter(p => p.world === mob.world && (p.gameMode === 0 || p.gameMode === 2) && p.health > 0 && p.position.distanceTo(mob.position) <= range);
    const nearest = (mob, range) => {
        let best;
        let bestD = Infinity;
        for (const p of targetsOf(mob, range)) {
            const d = p.position.distanceTo(mob.position);
            if (d < bestD) {
                best = p;
                bestD = d;
            }
        }
        return best;
    };
    const move = (mob, dx, dz, speed) => {
        const len = Math.hypot(dx, dz);
        if (len < 1e-3 || speed === 0) {
            mob.velocity.x = 0;
            mob.velocity.z = 0;
            return;
        }
        mob.velocity.x = dx / len * speed;
        mob.velocity.z = dz / len * speed;
        face(mob, dx, dz);
        // a block in the way: hop over it (one block steps), swim up in water
        if (mob.onGround && mob.hitWall)
            mob.velocity.y = 7.6;
        if ((mob.inWater || mob.inLava) && !mob.isFlyer)
            mob.velocity.y = Math.max(mob.velocity.y, 3);
    };
    const wander = (mob, speed, now) => {
        const s = mob.ai.state;
        if (!s.until || now > s.until) {
            s.until = now + 40 + serv.randInt(0, 80);
            const a = serv.randFloat() * Math.PI * 2;
            s.dx = serv.randFloat() < 0.4 ? 0 : Math.cos(a);
            s.dz = serv.randFloat() < 0.4 ? 0 : Math.sin(a);
        }
        move(mob, s.dx, s.dz, speed * 0.5);
    };
    const strike = (mob, target, damage, now, cooldown = 20) => {
        if (now - (mob.ai.state.lastHit ?? 0) < cooldown)
            return;
        mob.ai.state.lastHit = now;
        mob._writeOthersNearby('animation', { entityId: mob.id, animation: 0 });
        serv.hurt(target, damage, { source: mob, from: mob.position });
    };
    const INVALID_GROUND = new Set(['air', 'cave_air', 'void_air', 'water', 'flowing_water', 'lava', 'flowing_lava', 'fire', 'soul_fire', 'barrier', 'structure_void']);
    const UNDEAD = new Set(['zombie', 'husk', 'drowned', 'zombie_villager', 'skeleton', 'stray', 'wither_skeleton']);
    const blockAt = (world, x, y, z) => {
        try {
            return world.sync.getBlock(new vec3_1.Vec3(x, y, z));
        }
        catch {
            return null;
        }
    };
    const isPassable = (block) => !block || block.boundingBox !== 'block';
    const isOpaque = (block) => block && block.boundingBox === 'block' && block.transparent !== true;
    const hasLineOfSight = (mob, target) => {
        const world = mob.world;
        if (!world)
            return true;
        const eyeY = mob.position.y + Math.min(1.6, (mob.size?.y ?? 1.8) * 0.85);
        const tEye = target.position.y + (target.type === 'player' ? 1.62 : (target.size?.y ?? 1.8) * 0.85);
        const dx = target.position.x - mob.position.x;
        const dy = tEye - eyeY;
        const dz = target.position.z - mob.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.6)
            return true;
        const steps = Math.ceil(dist / 0.3);
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const b = blockAt(world, Math.floor(mob.position.x + dx * t), Math.floor(eyeY + dy * t), Math.floor(mob.position.z + dz * t));
            if (isOpaque(b))
                return false;
        }
        return true;
    };
    const walkY = (world, x, z, fromY, need) => {
        for (const dy of [0, 1, -1, -2, -3]) {
            const y = fromY + dy;
            const below = blockAt(world, x, y - 1, z);
            if (!below || below.boundingBox !== 'block' || INVALID_GROUND.has(below.name))
                continue;
            let clear = true;
            for (let k = 0; k < need; k++) {
                if (!isPassable(blockAt(world, x, y + k, z))) {
                    clear = false;
                    break;
                }
            }
            if (clear)
                return y;
        }
        return undefined;
    };
    const findPath = (mob, target, maxNodes = 260) => {
        const world = mob.world;
        if (!world || mob.isFlyer)
            return null;
        const start = mob.position.floored();
        const goal = target.position.floored();
        if (Math.abs(start.x - goal.x) > 40 || Math.abs(start.z - goal.z) > 40)
            return null;
        const need = (mob.size?.y ?? 1.8) > 1.5 ? 2 : 1;
        const keyOf = (x, y, z) => `${x},${y},${z}`;
        const startKey = keyOf(start.x, start.y, start.z);
        const open = [{ x: start.x, y: start.y, z: start.z, g: 0, f: Math.abs(start.x - goal.x) + Math.abs(start.z - goal.z), key: startKey }];
        const gScore = new Map([[startKey, 0]]);
        const came = new Map();
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        let goalNode;
        let expanded = 0;
        while (open.length && expanded < maxNodes) {
            let bi = 0;
            for (let i = 1; i < open.length; i++)
                if (open[i].f < open[bi].f)
                    bi = i;
            const cur = open.splice(bi, 1)[0];
            expanded++;
            if (cur.x === goal.x && cur.z === goal.z) {
                goalNode = cur;
                break;
            }
            for (const [dx, dz] of dirs) {
                const nx = cur.x + dx;
                const nz = cur.z + dz;
                const ny = walkY(world, nx, nz, cur.y, need);
                if (ny === undefined)
                    continue;
                const nk = keyOf(nx, ny, nz);
                const tentative = cur.g + 1 + Math.abs(ny - cur.y) * 0.6;
                if (tentative >= (gScore.get(nk) ?? Infinity))
                    continue;
                gScore.set(nk, tentative);
                came.set(nk, cur.key);
                open.push({ x: nx, y: ny, z: nz, g: tentative, f: tentative + Math.abs(nx - goal.x) + Math.abs(nz - goal.z), key: nk });
            }
        }
        if (!goalNode)
            return null;
        const cells = [];
        let k = goalNode.key;
        while (k && k !== startKey) {
            const [x, y, z] = k.split(',').map(Number);
            cells.push(new vec3_1.Vec3(x + 0.5, y, z + 0.5));
            k = came.get(k);
        }
        cells.reverse();
        return cells;
    };
    /** Follow an A* path towards `target`, recomputed every second or when the target moves. Returns the current waypoint. */
    const pathStep = (mob, target, now) => {
        const s = mob.ai.state;
        const goalMoved = !s.pathGoal || Math.hypot(s.pathGoal.x - target.position.x, s.pathGoal.z - target.position.z) > 2.5;
        if (!s.path || now - (s.pathAt ?? -999) >= 20 || goalMoved || s.pathIndex >= s.path.length) {
            s.path = findPath(mob, target);
            s.pathIndex = 0;
            s.pathAt = now;
            s.pathGoal = target.position.clone();
        }
        if (!s.path || !s.path.length)
            return null;
        while (s.pathIndex < s.path.length) {
            const wp = s.path[s.pathIndex];
            const dx = wp.x - mob.position.x;
            const dz = wp.z - mob.position.z;
            if (Math.hypot(dx, dz) < 0.55) {
                s.pathIndex++;
                continue;
            }
            return wp;
        }
        return null;
    };
    /** nearest player in range that the mob can actually see (keeps a recently seen target for a second) */
    const nearestVisible = (mob, range) => {
        const s = mob.ai.state;
        const current = s.targetId !== undefined ? serv.entities[s.targetId] : undefined;
        if (current && current.type === 'player' && current.world === mob.world && current.health > 0 &&
            (current.gameMode === 0 || current.gameMode === 2) && current.position.distanceTo(mob.position) <= range * 1.4) {
            if (hasLineOfSight(mob, current)) {
                s.seenUntil = serv.tickCount + 20;
                return current;
            }
            if (s.seenUntil && serv.tickCount < s.seenUntil)
                return current;
        }
        let best;
        let bestD = Infinity;
        for (const p of targetsOf(mob, range)) {
            if (!hasLineOfSight(mob, p))
                continue;
            const d = p.position.distanceTo(mob.position);
            if (d < bestD) {
                best = p;
                bestD = d;
            }
        }
        if (best) {
            s.targetId = best.id;
            s.seenUntil = serv.tickCount + 20;
        }
        else {
            s.targetId = undefined;
        }
        return best;
    };
    const isSkyExposed = (world, x, y, z) => {
        const minY = world['min_y'] ?? 0;
        const maxY = minY + (world['height'] ?? 256) - 1;
        for (let yy = y + 1; yy <= maxY; yy++) {
            const b = blockAt(world, x, yy, z);
            if (!b)
                return true;
            if (b.boundingBox === 'block')
                return false;
        }
        return true;
    };
    const tickMob = (mob, now) => {
        const ai = mob.ai;
        const def = ai.def;
        const speed = def.speed ?? 3;
        const provoked = ai.state.angryUntil > now ? serv.entities[ai.state.angryAt] : undefined;
        switch (ai.kind) {
            case 'melee':
            case 'neutral': {
                const target = ai.kind === 'neutral' ? provoked : nearestVisible(mob, def.aggro ?? 16);
                if (!target || target.world !== mob.world) {
                    if (ai.kind === 'neutral')
                        wander(mob, speed, now);
                    else
                        wander(mob, speed * 0.6, now);
                    return;
                }
                const dx = target.position.x - mob.position.x;
                const dz = target.position.z - mob.position.z;
                const dist = Math.hypot(dx, dz);
                const reach = (mob.size.x / 2) + 0.6 + 0.3;
                if (dist > reach * 0.8) {
                    const wp = pathStep(mob, target, now);
                    if (wp)
                        move(mob, wp.x - mob.position.x, wp.z - mob.position.z, speed);
                    else
                        move(mob, dx, dz, speed);
                }
                else {
                    move(mob, 0, 0, 0);
                }
                face(mob, dx, dz);
                if (dist < reach + 0.4 && Math.abs(target.position.y - mob.position.y) < 1.8)
                    strike(mob, target, def.damage ?? 2, now);
                return;
            }
            case 'creeper': {
                const target = nearestVisible(mob, def.aggro ?? 16);
                const s = ai.state;
                if (!target) {
                    s.fuse = undefined;
                    wander(mob, speed * 0.6, now);
                    return;
                }
                const dx = target.position.x - mob.position.x;
                const dz = target.position.z - mob.position.z;
                const dist = Math.hypot(dx, dz);
                face(mob, dx, dz);
                if (dist < 3 && Math.abs(target.position.y - mob.position.y) < 2) {
                    s.fuse ??= now;
                    move(mob, 0, 0, 0);
                    if (now - s.fuse >= 30) {
                        const world = mob.world;
                        const pos = mob.position.offset(0, 0.5, 0);
                        mob.dead = true;
                        mob.ai = undefined;
                        mob.destroy();
                        void serv.explode(world, pos, 3, { source: mob, breakBlocks: serv.gamerules?.mobGriefing !== false });
                    }
                }
                else {
                    s.fuse = undefined;
                    const wp = pathStep(mob, target, now);
                    if (wp)
                        move(mob, wp.x - mob.position.x, wp.z - mob.position.z, speed);
                    else
                        move(mob, dx, dz, speed);
                }
                return;
            }
            case 'skeleton': {
                const target = nearestVisible(mob, def.aggro ?? 16);
                if (!target) {
                    wander(mob, speed * 0.6, now);
                    return;
                }
                const dx = target.position.x - mob.position.x;
                const dz = target.position.z - mob.position.z;
                const dist = Math.hypot(dx, dz);
                face(mob, dx, dz);
                if (dist > 10) {
                    const wp = pathStep(mob, target, now);
                    if (wp)
                        move(mob, wp.x - mob.position.x, wp.z - mob.position.z, speed);
                    else
                        move(mob, dx, dz, speed);
                }
                else if (dist < 5)
                    move(mob, -dx, -dz, speed);
                else
                    move(mob, 0, 0, 0);
                if (now - (ai.state.lastShot ?? 0) > 40 && dist < 14 && hasLineOfSight(mob, target)) {
                    ai.state.lastShot = now;
                    serv.projectiles?.shootArrow(mob, target.position.offset(0, 1.2, 0), { damage: 3 });
                }
                return;
            }
            case 'blaze': {
                const target = nearestVisible(mob, def.aggro ?? 48);
                const s = ai.state;
                if (!target) {
                    mob.velocity.set(0, Math.sin(now / 35) * 0.6, 0);
                    return;
                }
                const dx = target.position.x - mob.position.x;
                const dz = target.position.z - mob.position.z;
                const dist = Math.hypot(dx, dz);
                face(mob, dx, dz);
                // hover 2-5 blocks above the player's feet, drift sideways while shooting, come closer when far away
                const wantY = target.position.y + 2.5 + Math.sin(now / 45 + mob.id) * 1.5;
                const vy = Math.max(-3.5, Math.min(3.5, (wantY - mob.position.y) * 2.5));
                const side = Math.sin(now / 75 + mob.id * 3) * 1.5;
                const ux = dist > 0.01 ? dx / dist : 0;
                const uz = dist > 0.01 ? dz / dist : 0;
                const approach = dist > 14 ? speed : dist < 6 ? -speed * 0.7 : 0;
                mob.velocity.set(ux * approach - uz * side, vy, uz * approach + ux * side);
                if (mob.hitWall && vy < 1)
                    mob.velocity.y = 3;
                // three fireballs in a row, then a pause (Blaze: 3 shots, 100 ticks cooldown)
                if (dist < 20) {
                    s.burst ??= 0;
                    const gap = s.burst > 0 ? 6 : 60;
                    if (now - (s.lastShot ?? 0) > gap) {
                        s.lastShot = now;
                        s.burst = s.burst >= 2 ? 0 : s.burst + 1;
                        serv.projectiles?.shootFireball(mob, target.position.offset(0, 0.9, 0));
                    }
                }
                return;
            }
            case 'wander': {
                if (ai.state.fleeUntil > now) {
                    const a = serv.entities[ai.state.angryAt];
                    if (a) {
                        move(mob, mob.position.x - a.position.x, mob.position.z - a.position.z, speed * 2.2);
                        return;
                    }
                }
                wander(mob, speed, now);
                return;
            }
            default:
        }
    };
    let tickN = 0;
    serv.on('tick', () => {
        const now = serv.tickCount;
        tickN++;
        for (const mob of Object.values(serv.entities)) {
            if (mob.deathTick !== undefined && now >= mob.deathTick) {
                mob.destroy();
                continue;
            }
            if (!mob.ai || !mob.ready || mob.dead || mob.type !== 'mob')
                continue;
            if (mob.ai.kind === 'dragon')
                continue;
            if (mob.stunUntil && now < mob.stunUntil)
                continue;
            // undead burn in direct sunlight during the day (unless in water)
            if (UNDEAD.has(mob.name) && mob.world?.environment === 'normal') {
                if ((now + mob.id) % 20 === 0) {
                    const t = ((serv.time % 24000) + 24000) % 24000;
                    const day = t < 13000 || t > 23000;
                    const pos = mob.position.floored();
                    mob._burning = day && !mob.inWater && isSkyExposed(mob.world, pos.x, pos.y, pos.z);
                }
                if (mob._burning && now >= (mob._nextBurnTick ?? 0)) {
                    mob._nextBurnTick = now + 20;
                    serv.hurt(mob, 1, { bypassArmor: true, knockback: 0, source: 'on_fire' });
                }
            }
            try {
                tickMob(mob, now);
            }
            catch (e) {
                serv.warn?.('mob ai: ' + e.stack);
            }
        }
        // mobs far away from every player disappear (their chunks are not simulated)
        if (tickN % 100 === 0) {
            for (const mob of Object.values(serv.entities)) {
                if (!mob.ai || mob.type !== 'mob' || mob.ai.kind === 'dragon' || mob.persistent)
                    continue;
                if (!serv.players.some(p => p.world === mob.world && p.position.distanceTo(mob.position) < 128))
                    mob.destroy();
            }
        }
    });
    serv.on('mobDied', () => { });
};
exports.server = server;
/** mob side: damage, death, knockback bookkeeping */
const entity = function (entity, serv) {
    entity.die = (killer) => { serv.killMob(entity, killer); };
    entity.hitWall = false;
};
exports.entity = entity;
