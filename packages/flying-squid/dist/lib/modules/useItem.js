"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const minecraft_data_1 = __importDefault(require("minecraft-data"));
const server = (serv, { version }) => {
    const mcData = (0, minecraft_data_1.default)(version);
    const mobs = mcData.mobs;
    function getEntID(entName) {
        let foundID = '';
        Object.keys(mobs).forEach(mobID => {
            const mob = mobs[mobID];
            if ('minecraft:' + mob.name === entName) {
                foundID = mobID;
            }
        });
        return foundID;
    }
    serv.on('asap', () => {
        if (serv.supportFeature('theFlattening')) { // >1.12 support
            for (const mob of Object.values(mobs)) {
                const spawnEgg = mcData.itemsByName[mob.name + '_spawn_egg'];
                if (spawnEgg) {
                    serv.onItemPlace(spawnEgg.name, ({ player, placedPosition }) => {
                        serv.spawnMob(mob.id, player.world, placedPosition);
                        return { id: -1, data: 0 };
                    });
                }
            }
        }
        else {
            if (serv.supportFeature('entityMCPrefixed')) { // 1.12 support
                serv.onItemPlace('spawn_egg', ({ item, player, placedPosition }) => {
                    serv.spawnMob(getEntID(item.nbt?.value?.EntityTag?.value?.id?.value), player.world, placedPosition);
                    return { id: -1, data: 0 };
                });
            }
            else {
                if (serv.supportFeature('nbtOnMetadata')) { // 1.8 support
                    serv.onItemPlace('spawn_egg', ({ item, player, placedPosition }) => {
                        serv.spawnMob(item.metadata, player.world, placedPosition);
                        return { id: -1, data: 0 };
                    });
                }
                else {
                    serv.onItemPlace('spawn_egg', ({ item, player, placedPosition }) => {
                        serv.spawnMob(getEntID('minecraft:' + item.nbt?.value?.EntityTag?.value?.id?.value), player.world, placedPosition);
                        return { id: -1, data: 0 };
                    });
                }
            }
        }
    });
};
exports.server = server;
