"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blockDrops = blockDrops;
/** How many items a block gives without silk touch, from the vanilla loot tables. Those of minecraft-data are wrong for everything random, and for slabs they are those of the double one. */
const DROP_COUNTS = {
    clay: [4, 4], snow_block: [4, 4], bookshelf: [3, 3], ender_chest: [8, 8], campfire: [2, 2], redstone_ore: [4, 5], lapis_ore: [4, 9], copper_ore: [2, 5], nether_gold_ore: [2, 6],
    glowstone: [2, 4], sea_lantern: [2, 3], melon: [3, 7]
};
function dropCount(serv, block) {
    const [least, most] = DROP_COUNTS[block.replace(/^(deepslate|lit)_/, '')] ?? [1, 1];
    return serv.randInt ? serv.randInt(least, most) : least + Math.floor(Math.random() * (most - least + 1));
}
/** What a broken block gives: item ids and counts, random like in vanilla */
function blockDrops(serv, block, tool) {
    const { mcData } = serv;
    if (typeof mcData.blockLoot === 'undefined')
        return [{ id: serv.supportFeature('theFlattening') ? block.drops?.[0] : block.type }];
    let enchants;
    try {
        enchants = tool?.enchants;
    }
    catch (e) {
    }
    const silkTouch = enchants?.map(enchant => enchant.name).includes('silk_touch');
    const drops = (mcData.blockLoot?.[block.name]?.drops ?? []).filter(drop => !(drop[`${silkTouch ? 'noS' : 's'}ilkTouch`] ?? false));
    // the listed chances only count the entries of a table: leaves would give everything every time
    const leaves = /_leaves$/.test(block.name);
    const flint = serv.randChance ? serv.randChance(0.1) : Math.random() < 0.1;
    const keep = (item) => {
        if (block.name === 'gravel' && !silkTouch)
            return (item === 'flint') === flint;
        if (!leaves)
            return true;
        if (silkTouch || tool?.name === 'shears')
            return /_leaves$/.test(item);
        if (/_leaves$/.test(item))
            return false;
        const chance = item === 'stick' ? 0.02 : item === 'apple' ? 0.005 : item === 'jungle_sapling' ? 0.025 : 0.05;
        return serv.randChance ? serv.randChance(chance) : Math.random() < chance;
    };
    return drops.filter(drop => keep(drop.item)).map(drop => ({
        id: mcData.itemsByName[drop.item].id,
        count: drop.item === block.name ? 1 : dropCount(serv, block.name)
    }));
}
