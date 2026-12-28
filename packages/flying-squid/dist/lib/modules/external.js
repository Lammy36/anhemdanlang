"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entity = exports.player = exports.server = void 0;
const server = function (serv, settings) {
    const { plugins: externalPlugins = {} } = settings;
    serv.modules ??= {};
    serv.plugins ??= {};
    serv.pluginCount = Object.values(serv.modules).length + Object.values(serv.plugins).length;
    serv.externalPluginsLoaded = false;
    serv.addPlugin = (name, plugin, set) => {
        if (!name || !plugin)
            serv.err('Failed to load plugin: Name and object is required');
        serv.plugins[name] = {
            id: serv.pluginCount,
            name,
            player: plugin.player,
            entity: plugin.entity,
            server: plugin.server,
            settings: set,
            enabled: true
        };
        serv.pluginCount++;
        if (serv.externalPluginsLoaded && plugin.server)
            serv.plugins[name].server.call(plugin, serv, settings);
    };
    Object.keys(externalPlugins).forEach((p) => {
        if (externalPlugins[p].disabled)
            return;
        serv.addPlugin(p, module['require'](p), externalPlugins[p]);
    });
    serv.on('pluginsReady', () => {
        serv.info(`${serv.pluginCount} plugins loaded`);
    });
    serv.externalPluginsLoaded = true;
};
exports.server = server;
const player = function (player, serv) {
};
exports.player = player;
const entity = function (entity, serv) {
    entity.pluginData = {};
    Object.keys(serv.modules).forEach(p => {
        entity.pluginData[p] = {};
    });
    entity.getData = (pluginName) => {
        if (typeof pluginName === 'object')
            pluginName = pluginName.name;
        return entity.pluginData[pluginName] || null;
    };
};
exports.entity = entity;
