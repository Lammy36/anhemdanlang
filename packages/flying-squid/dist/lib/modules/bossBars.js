"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = exports.BossBarFlags = exports.BossBarDividers = exports.BossBarColor = void 0;
const entityPackets_1 = require("../entityPackets");
var BossBarColor;
(function (BossBarColor) {
    BossBarColor[BossBarColor["PINK"] = 0] = "PINK";
    BossBarColor[BossBarColor["BLUE"] = 1] = "BLUE";
    BossBarColor[BossBarColor["RED"] = 2] = "RED";
    BossBarColor[BossBarColor["GREEN"] = 3] = "GREEN";
    BossBarColor[BossBarColor["YELLOW"] = 4] = "YELLOW";
    BossBarColor[BossBarColor["PURPLE"] = 5] = "PURPLE";
    BossBarColor[BossBarColor["WHITE"] = 6] = "WHITE";
})(BossBarColor || (exports.BossBarColor = BossBarColor = {}));
var BossBarDividers;
(function (BossBarDividers) {
    BossBarDividers[BossBarDividers["NONE"] = 0] = "NONE";
    BossBarDividers[BossBarDividers["NOTCHES_6"] = 1] = "NOTCHES_6";
    BossBarDividers[BossBarDividers["NOTCHES_10"] = 2] = "NOTCHES_10";
    BossBarDividers[BossBarDividers["NOTCHES_12"] = 3] = "NOTCHES_12";
    BossBarDividers[BossBarDividers["NOTCHES_20"] = 4] = "NOTCHES_20";
})(BossBarDividers || (exports.BossBarDividers = BossBarDividers = {}));
var BossBarFlags;
(function (BossBarFlags) {
    BossBarFlags[BossBarFlags["NONE"] = 0] = "NONE";
    BossBarFlags[BossBarFlags["DARKEN_SKY"] = 1] = "DARKEN_SKY";
    BossBarFlags[BossBarFlags["DRAGON_BAR"] = 2] = "DRAGON_BAR";
    BossBarFlags[BossBarFlags["CREATE_FOG"] = 4] = "CREATE_FOG";
})(BossBarFlags || (exports.BossBarFlags = BossBarFlags = {}));
const BOSS_BAR_ACTIONS = {
    ADD: 0,
    REMOVE: 1,
    UPDATE_HEALTH: 2,
    UPDATE_TITLE: 3,
    UPDATE_STYLE: 4,
    UPDATE_FLAGS: 5
};
const server = function (serv, options) {
    // Store boss bars in server
    serv.bossBars = {};
    const sendBossBarPacket = (bossBar, action, players, additionalData = {}) => {
        const formattedTitle = (0, entityPackets_1.displayText)(serv, bossBar.title);
        const packet = {
            entityUUID: bossBar.uuid,
            action,
            title: formattedTitle,
            health: bossBar.health,
            color: bossBar.color,
            dividers: bossBar.dividers,
            flags: bossBar.flags,
            ...additionalData
        };
        if (players) {
            serv._writeArray('boss_bar', packet, players);
        }
        else {
            serv._writeAll('boss_bar', packet);
        }
    };
    // Send boss bars to new players
    serv.on('newPlayer', (player) => {
        Object.values(serv.bossBars).forEach((bossBar) => {
            sendBossBarPacket(bossBar, BOSS_BAR_ACTIONS.ADD, [player]);
        });
    });
    serv['testBossbar'] = () => {
        // Create test boss bar
        const bossBar = serv.createBossBar(undefined, '§4§lBoss Battle', 1.0, BossBarColor.RED, BossBarDividers.NOTCHES_10, BossBarFlags.NONE);
        // Update health over time
        let health = 1.0;
        const interval = setInterval(() => {
            health -= 0.1;
            if (health <= 0) {
                clearInterval(interval);
                serv.removeBossBar(bossBar);
                return;
            }
            serv.updateBossBar(bossBar, {
                health,
                title: `§4§lBoss Battle §7(${Math.round(health * 100)}%)`
            });
        }, 1000);
    };
    serv.createBossBar = (uuid, title, health = 1.0, color = BossBarColor.BLUE, dividers = BossBarDividers.NOTCHES_10, flags = BossBarFlags.NONE) => {
        const randomUuid = () => Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        const finalUuid = uuid ?? randomUuid();
        const bossBar = {
            uuid: finalUuid,
            title,
            health,
            color,
            dividers,
            flags
        };
        // Store boss bar
        serv.bossBars[finalUuid] = bossBar;
        // Create boss bar for all players
        sendBossBarPacket(bossBar, 0);
        return bossBar;
    };
    serv.updateBossBar = (bossBar, updates) => {
        // Update local state
        Object.assign(bossBar, updates);
        Object.assign(serv.bossBars[bossBar.uuid], updates);
        const players = serv.players;
        if (updates.title) {
            sendBossBarPacket(bossBar, BOSS_BAR_ACTIONS.UPDATE_TITLE, players);
        }
        if (updates.health !== undefined) {
            sendBossBarPacket(bossBar, BOSS_BAR_ACTIONS.UPDATE_HEALTH, players, { health: updates.health });
        }
        if (updates.color !== undefined || updates.dividers !== undefined) {
            sendBossBarPacket(bossBar, BOSS_BAR_ACTIONS.UPDATE_STYLE, players, {
                color: updates.color ?? bossBar.color,
                dividers: updates.dividers ?? bossBar.dividers
            });
        }
        if (updates.flags !== undefined) {
            sendBossBarPacket(bossBar, BOSS_BAR_ACTIONS.UPDATE_FLAGS, players, { flags: updates.flags });
        }
    };
    serv.removeBossBar = (bossBar) => {
        sendBossBarPacket(bossBar, BOSS_BAR_ACTIONS.REMOVE);
        delete serv.bossBars[bossBar.uuid];
    };
};
exports.server = server;
