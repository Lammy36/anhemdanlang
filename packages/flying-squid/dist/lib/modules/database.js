"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const fs_1 = require("fs");
const path_1 = __importDefault(require("path"));
const DEFAULT_PLAYER_STORE = {
    stats: {
        totalPlayedMs: 0,
        totalPlacedBlocks: 0,
        longestSessionMs: 0,
    }
};
const server = function (serv, options) {
    // In-memory stores for player data and a flag for dirty tracking
    serv.playerStores ??= new Map();
    const dirtyStores = new Set();
    // Track loaded state
    let initialLoadComplete = false;
    const loadedPlayers = new Set();
    let totalJoinsComputed = false;
    serv.totalJoinsOnStart = 0;
    // API: get player store
    serv.getPlayerData = (uuid) => {
        let store = serv.playerStores.get(uuid);
        if (!store) {
            const newStore = JSON.parse(JSON.stringify(DEFAULT_PLAYER_STORE));
            serv.playerStores.set(uuid, newStore);
            store = newStore;
            dirtyStores.add(uuid);
            loadedPlayers.add(uuid); // Track new players
        }
        return store;
    };
    // API: update store via partial or updater function
    serv.updatePlayerData = (uuid, updater) => {
        const store = serv.getPlayerData(uuid);
        if (typeof updater === 'function') {
            updater(store);
        }
        else {
            Object.assign(store, updater);
        }
        dirtyStores.add(uuid);
    };
    serv.getAllPlayerData = async () => {
        // Get all known players from both stores and playerdata directory
        const allUuids = new Set();
        // Add all in-memory players
        for (const uuid of serv.playerStores.keys()) {
            allUuids.add(uuid);
        }
        // Add any players from disk that haven't been loaded yet
        if (options.worldFolder && !initialLoadComplete) {
            const dir = path_1.default.resolve(String(options.worldFolder), 'playerdata');
            try {
                const entries = await fs_1.promises.readdir(dir);
                // Compute total joins lazily if not done yet
                if (!totalJoinsComputed) {
                    serv.totalJoinsOnStart = entries.filter((f) => f.toLowerCase().endsWith('.dat')).length;
                    totalJoinsComputed = true;
                }
                for (const file of entries) {
                    if (file.toLowerCase().endsWith('.json')) {
                        const uuid = path_1.default.basename(file, '.json');
                        allUuids.add(uuid);
                    }
                }
            }
            catch (e) {
                serv.warn(`Failed to load player data from disk: ${String(e)}`);
            }
            initialLoadComplete = true;
        }
        // Load any unloaded players
        const loadPromises = [];
        for (const uuid of allUuids) {
            if (!loadedPlayers.has(uuid)) {
                loadPromises.push(serv.loadPlayerDataFromDisk(uuid)
                    .then(() => { loadedPlayers.add(uuid); })
                    .catch((e) => { serv.warn(`Failed to load player data ${uuid} from disk: ${String(e)}`); }));
            }
        }
        // Wait for all loads to complete
        if (loadPromises.length > 0) {
            await Promise.all(loadPromises);
        }
        // Return all player data
        return Array.from(allUuids).map(uuid => ({
            uuid,
            data: serv.getPlayerData(uuid)
        }));
    };
    // Load and save helpers
    const getJsonPath = (uuid) => options.worldFolder
        ? path_1.default.resolve(String(options.worldFolder), 'playerdata', `${uuid}.json`)
        : undefined;
    serv.loadPlayerDataFromDisk = async (uuid) => {
        const jsonPath = getJsonPath(uuid);
        if (!jsonPath)
            return false;
        try {
            const buf = await fs_1.promises.readFile(jsonPath);
            const parsed = JSON.parse(buf.toString('utf8'));
            // Ensure defaults
            const safe = {
                ...parsed,
                stats: { ...DEFAULT_PLAYER_STORE.stats, ...(parsed?.stats ?? {}) },
            };
            serv.playerStores.set(uuid, safe);
            return false;
        }
        catch (e) {
            // initialize default if file does not exist or invalid
            serv.playerStores.set(uuid, JSON.parse(JSON.stringify(DEFAULT_PLAYER_STORE)));
            dirtyStores.add(uuid);
            return true;
        }
    };
    serv.savePlayerDataToDisk = async (uuid) => {
        const jsonPath = getJsonPath(uuid);
        if (!jsonPath)
            return;
        try {
            await fs_1.promises.mkdir(path_1.default.dirname(jsonPath), { recursive: true });
            const data = serv.getPlayerData(uuid);
            await fs_1.promises.writeFile(jsonPath, JSON.stringify(data));
            dirtyStores.delete(uuid);
        }
        catch {
            // ignore write errors for now
        }
    };
    serv.saveAllPlayerDataToDisk = async () => {
        const uuids = Array.from(dirtyStores.values());
        await Promise.all(uuids.map((uuid) => serv.savePlayerDataToDisk(uuid)));
    };
    serv.cleanupFunctions.push(() => {
        serv.saveAllPlayerDataToDisk();
    });
};
exports.server = server;
const player = function (player, serv, options) {
    // Load the JSON store once base player data is ready
    player.on('dataLoaded', async () => {
        const isFresh = await serv.loadPlayerDataFromDisk(player.uuid);
        player.isFresh = isFresh;
        player.dataLoaded = true;
        player.db = serv.getPlayerData(player.uuid);
        player._sessionStartMs = Date.now();
        player.emit('databaseLoaded');
        // Track first and last login times and username
        const now = Date.now();
        player.db.meta ??= {};
        if (!player.db.meta.firstLoginMs)
            player.db.meta.firstLoginMs = now;
        player.db.meta.lastLoginMs = now;
        player.db.meta.username = player.username;
        await serv.savePlayerDataToDisk(player.uuid);
    });
    // Count placed blocks attempts
    player.on('blockPlaced', () => {
        const store = serv.getPlayerData(player.uuid);
        store.stats.totalPlacedBlocks += 1;
        serv.updatePlayerData(player.uuid, store);
    });
    // On disconnect, update played time and longest session
    player.on('disconnected', async () => {
        try {
            if (!player.ready)
                return;
            const start = player._sessionStartMs ?? Date.now();
            const sessionMs = Math.max(0, Date.now() - start);
            const store = serv.getPlayerData(player.uuid);
            store.stats.totalPlayedMs += sessionMs;
            if (sessionMs > store.stats.longestSessionMs)
                store.stats.longestSessionMs = sessionMs;
            await Promise.all([serv.savePlayerDataToDisk(player.uuid), player.save()]);
        }
        catch { /* ignore */ }
    });
};
exports.player = player;
