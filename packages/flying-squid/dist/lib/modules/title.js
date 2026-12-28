"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const utils_1 = require("../../utils");
const server = function (serv, options) {
    const supportsNewTitle = (0, utils_1.versionToNumber)(options.version) >= (0, utils_1.versionToNumber)('1.17');
    const titleText = (text) => serv._createNetworkEncodedChatComponent?.(text) ?? JSON.stringify(typeof text === 'string' ? { text } : text);
    serv.sendTitle = (player, title, subtitle, fadeIn = 10, stay = 70, fadeOut = 20) => {
        if (supportsNewTitle) {
            // 1.17+ uses separate packets
            if (title) {
                serv.sendTitleText(player, title);
            }
            if (subtitle) {
                serv.sendSubtitle(player, subtitle);
            }
            player._client.write('set_title_time', {
                fadeIn,
                stay,
                fadeOut
            });
        }
        else {
            player._client.write('title', {
                action: 3,
                fadeIn,
                stay,
                fadeOut
            });
            if (title) {
                serv.sendTitleText(player, title);
            }
            if (subtitle) {
                serv.sendSubtitle(player, subtitle);
            }
        }
    };
    serv.sendTitleText = (player, title) => {
        if (supportsNewTitle) {
            player._client.write('set_title_text', {
                text: titleText(title)
            });
        }
        else {
            player._client.write('title', {
                action: 0,
                text: titleText(title)
            });
        }
    };
    serv.sendSubtitle = (player, subtitle) => {
        if (supportsNewTitle) {
            player._client.write('set_title_subtitle', {
                text: titleText(subtitle)
            });
        }
        else {
            player._client.write('title', {
                action: 1,
                text: titleText(subtitle)
            });
        }
    };
    serv.setTitleTimes = (player, fadeIn = 10, stay = 70, fadeOut = 20) => {
        if (supportsNewTitle) {
            player._client.write('set_title_time', {
                fadeIn,
                stay,
                fadeOut
            });
        }
        else {
            player._client.write('title', {
                action: 3,
                fadeIn,
                stay,
                fadeOut
            });
        }
    };
    serv.sendActionBar = (player, message) => {
        if (supportsNewTitle) {
            // 1.17+ has dedicated action bar packet
            player._client.write('action_bar', {
                text: titleText(message)
            });
        }
        else {
            // Pre-1.17 uses title packet with action 2
            player._client.write('title', {
                action: 2, // Action bar
                text: titleText(message)
            });
        }
    };
    serv.clearTitle = (player) => {
        if (supportsNewTitle) {
            player._client.write('clear_titles', {
                reset: false
            });
        }
        else {
            player._client.write('title', {
                action: 4
            });
        }
    };
    serv.resetTitle = (player) => {
        if (supportsNewTitle) {
            player._client.write('clear_titles', {
                reset: true
            });
        }
        else {
            player._client.write('title', {
                action: 5
            });
        }
    };
};
exports.server = server;
