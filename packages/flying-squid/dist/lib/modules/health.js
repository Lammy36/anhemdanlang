"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const MAX_HEALTH = 20;
const MAX_FOOD = 20;
const ALWAYS_EDIBLE = new Set(['golden_apple', 'enchanted_golden_apple', 'honey_bottle', 'milk_bucket', 'suspicious_stew']);
const EAT_TICKS = 32;
// Vanilla item components: dried kelp is 0.8s, honey bottle is 2s, most foods are 1.6s.
const USE_DURATION_TICKS = { dried_kelp: 16, honey_bottle: 40 };
const server = function (serv) {
    const mcData = serv.mcData;
    const foods = mcData?.foodsByName ?? {};
    const addExhaustion = (player, amount) => {
        if (player.gameMode !== 0 && player.gameMode !== 2) return;
        if (serv.difficulty === 0) return;
        player.exhaustion = Math.min(40, (player.exhaustion ?? 0) + amount);
    };
    const blockNameAt = (player, pos) => {
        try {
            const block = player.world?.sync?.getBlock?.(pos);
            if (!block) return undefined;
            return block.name ?? serv.mcData?.blocks?.[block.type]?.name;
        } catch {
            return undefined;
        }
    };
    const isLiquid = (name) => name === 'water' || name === 'flowing_water' || name === 'lava' || name === 'flowing_lava';
    serv.addExhaustion = addExhaustion;
    const sendFood = (player) => {
        if (player._client?.write) {
            player._client.write('update_health', {
                food: player.food,
                foodSaturation: player.foodSaturation,
                health: player.health
            });
        }
    };
    serv.on('tick', () => {
        for (const player of serv.players) {
            if (!player || player.health <= 0 || player.gameMode === 3)
                continue;
            player.food ??= MAX_FOOD;
            player.foodSaturation ??= 5;
            player.exhaustion ??= 0;
            player.airSupply ??= 300;
            player.fireTicks ??= 0;
            // --- environment: fire, lava, drowning ---
            const feetPos = player.position.floored();
            const feetName = blockNameAt(player, feetPos);
            const headName = blockNameAt(player, player.position.offset(0, 1.62, 0).floored());
            const inLava = feetName === 'lava' || feetName === 'flowing_lava';
            const inFire = feetName === 'fire';
            const headInWater = headName === 'water' || headName === 'flowing_water';
            if (inLava) {
                player.fireTicks = 300;
                serv.hurt(player, 4, { bypassArmor: true, knockback: 0, source: 'lava' });
            }
            else if (inFire) {
                player.fireTicks = Math.max(player.fireTicks, 160);
            }
            if (player.fireTicks > 0) {
                if (player.fireTicks % 20 === 0) {
                    serv.hurt(player, 1, { bypassArmor: true, knockback: 0, source: 'on_fire' });
                }
                player.fireTicks--;
            }
            if (headInWater) {
                player.airSupply = Math.max(0, player.airSupply - 1);
                if (player.airSupply <= 0) {
                    player.drownTimer = (player.drownTimer ?? 0) + 1;
                    if (player.drownTimer >= 20) {
                        player.drownTimer = 0;
                        serv.hurt(player, 2, { bypassArmor: true, knockback: 0, source: 'drown' });
                    }
                }
                else {
                    player.drownTimer = 0;
                }
            }
            else {
                player.airSupply = Math.min(300, player.airSupply + 4);
                player.drownTimer = 0;
            }
            // --- item use (eating / drinking) ---
            const use = player.itemUse;
            if (use) {
                const held = player.inventory.slots[use.slot];
                if (!held || held.type !== use.itemType) {
                    player.itemUse = undefined;
                }
                else if (serv.tickCount - use.startTick >= (USE_DURATION_TICKS[held.name] ?? EAT_TICKS)) {
                    player.itemUse = undefined;
                    const food = foods[held.name];
                    if (food) {
                        const creative = player.gameMode === 1;
                        const nutrition = food.foodPoints ?? 0;
                        const saturation = food.saturation ?? 0;
                        player.food = Math.min(MAX_FOOD, (player.food ?? MAX_FOOD) + nutrition);
                        player.foodSaturation = Math.min(player.food, (player.foodSaturation ?? 0) + saturation);
                        if (!creative) {
                            held.count--;
                            player.inventory.updateSlot(use.slot, held.count > 0 ? held : null);
                        }
                        serv.playSound?.('entity.player.burp', player.world, player.position);
                        applyFoodEffects(player, held.name);
                        sendFood(player);
                        player._client.write('entity_status', { entityId: player.id, entityStatus: 9 });
                    }
                }
            }
            // --- exhaustion -> saturation / food ---
            const hungerEffect = player.effects?.[16];
            if (hungerEffect && hungerEffect.endTick > serv.tickCount) {
                addExhaustion(player, 0.005 * ((hungerEffect.amplifier ?? 0) + 1));
            }
            if ((player.exhaustion ?? 0) > 4) {
                player.exhaustion -= 4;
                if ((player.foodSaturation ?? 0) > 0) {
                    player.foodSaturation = Math.max(0, player.foodSaturation - 1);
                }
                else if (serv.difficulty !== 0) {
                    player.food = Math.max(0, (player.food ?? MAX_FOOD) - 1);
                }
                sendFood(player);
            }
            // --- natural regeneration / starvation ---
            const naturalRegeneration = serv.gamerules?.naturalRegeneration !== false;
            if (naturalRegeneration && player.health > 0 && player.health < MAX_HEALTH) {
                if ((player.foodSaturation ?? 0) > 0 && (player.food ?? 0) >= MAX_FOOD) {
                    player.foodTickTimer = (player.foodTickTimer ?? 0) + 1;
                    if (player.foodTickTimer >= 10) {
                        const f = Math.min(player.foodSaturation, 6);
                        player.updateHealth(Math.min(MAX_HEALTH, player.health + f / 6));
                        addExhaustion(player, f);
                        player.foodTickTimer = 0;
                    }
                }
                else if ((player.food ?? 0) >= 18) {
                    player.foodTickTimer = (player.foodTickTimer ?? 0) + 1;
                    if (player.foodTickTimer >= 80) {
                        player.updateHealth(Math.min(MAX_HEALTH, player.health + 1));
                        addExhaustion(player, 6);
                        player.foodTickTimer = 0;
                    }
                }
                else {
                    player.foodTickTimer = 0;
                }
            }
            else if ((player.food ?? 0) < 18) {
                player.foodTickTimer = 0;
            }
            if (serv.difficulty !== 0 && (player.food ?? MAX_FOOD) <= 0) {
                player.starveTimer = (player.starveTimer ?? 0) + 1;
                if (player.starveTimer >= 80) {
                    player.starveTimer = 0;
                    const minHealth = serv.difficulty === 1 ? 10 : serv.difficulty === 2 ? 1 : 0;
                    if (player.health > minHealth) {
                        serv.hurt(player, 1, { bypassArmor: true, knockback: 0, source: 'starve' });
                    }
                }
            }
            else {
                player.starveTimer = 0;
            }
            // --- active potion effects that change health ---
            const effects = player.effects;
            if (effects) {
                const regen = effects[9];
                if (regen && regen.endTick > serv.tickCount) {
                    player.regenEffectTimer = (player.regenEffectTimer ?? 0) + 1;
                    const interval = Math.max(1, 50 >> (regen.amplifier ?? 0));
                    if (player.regenEffectTimer >= interval) {
                        player.regenEffectTimer = 0;
                        if (player.health < MAX_HEALTH)
                            player.updateHealth(Math.min(MAX_HEALTH, player.health + 1));
                    }
                }
                else {
                    player.regenEffectTimer = 0;
                }
                const poison = effects[18];
                if (poison && poison.endTick > serv.tickCount) {
                    player.poisonTimer = (player.poisonTimer ?? 0) + 1;
                    const interval = Math.max(1, 25 >> (poison.amplifier ?? 0));
                    if (player.poisonTimer >= interval) {
                        player.poisonTimer = 0;
                        if (player.health > 1)
                            player.updateHealth(Math.max(1, player.health - 1));
                    }
                }
                else {
                    player.poisonTimer = 0;
                }
                const wither = effects[19];
                if (wither && wither.endTick > serv.tickCount) {
                    player.witherTimer = (player.witherTimer ?? 0) + 1;
                    const interval = Math.max(1, 40 >> (wither.amplifier ?? 0));
                    if (player.witherTimer >= interval) {
                        player.witherTimer = 0;
                        serv.hurt(player, 1, { bypassArmor: true, knockback: 0, source: 'wither' });
                    }
                }
                else {
                    player.witherTimer = 0;
                }
            }
        }
    });
    function applyFoodEffects(player, itemName) {
        if (!player.addEffect) return;
        if (itemName === 'golden_apple') {
            player.addEffect(21, { amplifier: 0, duration: 2400 });
            player.addEffect(9, { amplifier: 1, duration: 100 });
        }
        else if (itemName === 'enchanted_golden_apple') {
            player.addEffect(21, { amplifier: 3, duration: 2400 });
            player.addEffect(9, { amplifier: 1, duration: 400 });
            player.addEffect(10, { amplifier: 0, duration: 6000 });
            player.addEffect(10, { amplifier: 0, duration: 6000 });
        }
        else if (itemName === 'poisonous_potato' || itemName === 'spider_eye') {
            player.addEffect(18, { amplifier: 0, duration: itemName === 'spider_eye' ? 100 : 100 });
        }
        else if (itemName === 'rotten_flesh' || itemName === 'raw_chicken') {
            player.addEffect(16, { amplifier: 0, duration: 600 });
        }
    }
};
exports.server = server;
const player = function (player, serv) {
    player.food ??= 20;
    player.foodSaturation ??= 5;
    player.exhaustion ??= 0;
    player.foodTickTimer ??= 0;
    player.airSupply ??= 300;
    player.fireTicks ??= 0;
    player.health ??= 20;
    player.maxHealth = 20;
    function sendHealthPacket() {
        player._client.write('update_health', {
            food: player.food,
            foodSaturation: player.foodSaturation,
            health: player.health
        });
    }
    player.updateHealth = (health) => {
        player.health = Math.max(0, Math.min(player.maxHealth ?? 20, health));
        sendHealthPacket();
    };
    player.updateFood = (food) => {
        player.food = Math.max(0, Math.min(20, food));
        sendHealthPacket();
    };
    player.updateFoodSaturation = (foodSaturation) => {
        player.foodSaturation = Math.max(0, Math.min(player.food ?? 20, foodSaturation));
        sendHealthPacket();
    };
    player._client.on('use_item', ({ hand = 0 } = {}) => {
        if (player.itemUse || player.health <= 0)
            return;
        const slot = hand === 0 ? 36 + player.heldItemSlot : 45;
        const held = player.inventory.slots[slot];
        if (!held || held.type === -1)
            return;
        const foods = serv.mcData?.foodsByName ?? {};
        const food = foods[held.name];
        if (!food)
            return;
        if ((player.food ?? 20) >= 20 && !ALWAYS_EDIBLE.has(held.name))
            return;
        player.itemUse = { slot, itemType: held.type, itemName: held.name, startTick: serv.tickCount };
        serv.playSound?.('entity.generic.eat', player.world, player.position);
    });
    player._client.on('block_dig', ({ status }) => {
        if (status === 5 && player.itemUse) {
            // releasing use before the 32 use ticks finish cancels eating (bow release is handled separately)
            const held = player.inventory.slots[36 + player.heldItemSlot];
            if (held?.name !== 'bow')
                player.itemUse = undefined;
        }
    });
    player.cancelItemUse = () => { player.itemUse = undefined; };
};
exports.player = player;
