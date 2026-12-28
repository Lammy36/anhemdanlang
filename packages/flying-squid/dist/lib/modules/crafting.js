"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
/** The crafting table. The crafting itself (also of the 2x2 grid in the inventory) is in `windowClicks.ts`. */
const server = (serv) => {
    serv.once('asap', () => {
        serv.onBlockInteraction(serv.mcData.blocksByName.crafting_table.name, ({ player }) => {
            player.openCustomWindow({
                inventoryType: serv.supportFeature('village&pillageInventoryWindows') ? 'minecraft:crafting' : 'minecraft:crafting_table',
                title: { translate: 'container.crafting' },
                windowSlots: {},
                rules: { crafting: { start: 1, width: 3 } }
            });
            return true;
        });
    });
};
exports.server = server;
