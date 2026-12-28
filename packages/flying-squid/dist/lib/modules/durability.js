"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = exports.wearOf = void 0;
exports.wearItem = wearItem;
const itemComponents_1 = require("../itemComponents");
const windowClicks_1 = require("../windowClicks");
const WEAR = [
    [/_(pickaxe|axe|shovel|hoe)$/, { mine: 1, attack: 2, use: 1 }],
    [/_sword$/, { mine: 2, attack: 1 }],
    [/^(trident|mace)$/, { mine: 2, attack: 1, use: 1 }],
    [/^shears$/, { mine: 1, use: 1 }],
    [/^(bow|crossbow|fishing_rod|flint_and_steel|brush)$/, { use: 1 }]
];
/** durability points one use costs, 0 for things that are no tools */
const wearOf = (itemName, use) => WEAR.find(([pattern]) => pattern.test(itemName))?.[1][use] ?? 0;
exports.wearOf = wearOf;
/** the item after losing `points`, null when it broke; `random` decides about Unbreaking */
function wearItem(item, points, random = Math.random) {
    const max = item.maxDurability;
    if (!max || points <= 0)
        return item;
    let unbreaking = 0;
    try {
        unbreaking = item.enchants?.find(({ name }) => name === 'unbreaking')?.lvl ?? 0;
    }
    catch { }
    let lost = 0;
    for (let i = 0; i < points; i++)
        if (random() < 1 / (unbreaking + 1))
            lost++;
    if (!lost)
        return item;
    const used = (item.durabilityUsed ?? 0) + lost;
    if (used >= max)
        return null;
    // `nbt` of older versions is shared by copies
    const worn = (0, windowClicks_1.withCount)(item, item.count);
    if (worn.nbt)
        worn.nbt = structuredClone(worn.nbt);
    (0, itemComponents_1.setItemDamage)(worn, used);
    return worn;
}
const server = function (serv) {
    serv.toolWear = new Map();
};
exports.server = server;
const player = function (player, serv) {
    player.wearHeldItem = (use) => {
        if (player.gameMode === 1 || player.gameMode === 3)
            return false;
        const slot = 36 + player.heldItemSlot;
        const item = player.inventory.slots[slot];
        if (!item)
            return false;
        const custom = serv.toolWear.get(item.name);
        const worn = typeof custom === 'function' ? custom(use, item, player) : wearItem(item, custom ? custom[use] ?? 0 : (0, exports.wearOf)(item.name, use), serv.randFloat);
        if (worn === item)
            return false;
        player.inventory.updateSlot(slot, worn);
        if (worn)
            return false;
        player._client.write('entity_status', { entityId: player.id, entityStatus: 47 });
        player._writeOthersNearby('entity_status', { entityId: player.id, entityStatus: 47 });
        player.emit('toolBroke', item);
        return true;
    };
};
exports.player = player;
