"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
const crypto_1 = require("crypto");
const utils_1 = require("../../utils");
const server = function (serv, options) {
    let currentResourcePack = null;
    serv.setResourcePack = async (config) => {
        // If hash not provided, try to fetch and hash the resource pack
        if (!config.hash && config.url.startsWith('http') && config.autoHash === true) {
            try {
                const response = await fetch(config.url);
                const buffer = await response.arrayBuffer();
                config.hash = (0, crypto_1.createHash)('sha1').update(Buffer.from(buffer)).digest('hex');
            }
            catch (err) {
                console.warn('Failed to fetch and hash resource pack from url:', config.url, err);
            }
        }
        currentResourcePack = config;
        return config;
    };
    if (options.resourcePack) {
        serv.setResourcePack(options.resourcePack);
    }
    serv.getCurrentResourcePack = () => currentResourcePack;
    // Handle sending resource pack on player join
    serv._server.on('playerJoin', (client) => {
        if (!currentResourcePack)
            return;
        const version = (0, utils_1.versionToNumber)(options.version);
        if (version >= (0, utils_1.versionToNumber)('1.17')) {
            const promptMessage = currentResourcePack.promptMessage;
            client.write('resource_pack_send', {
                url: currentResourcePack.url,
                hash: currentResourcePack.hash || '',
                forced: currentResourcePack.force || false,
                promptMessage: currentResourcePack.promptMessage ? JSON.stringify(typeof promptMessage === 'string' ? { text: promptMessage } : promptMessage) : undefined
            });
        }
        else {
            client.write('resource_pack_send', {
                url: currentResourcePack.url,
                hash: currentResourcePack.hash || ''
            });
        }
    });
};
exports.server = server;
