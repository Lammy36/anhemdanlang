"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.player = exports.server = void 0;
const itemComponents_1 = require("../itemComponents");
/* global BigInt */
const vec3_1 = require("vec3");
const crypto = __importStar(require("crypto"));
const prismarine_item_1 = __importDefault(require("prismarine-item"));
const playerDat = __importStar(require("../playerDat"));
const convertInventorySlotId = __importStar(require("../convertInventorySlotId"));
const utils_1 = require("../utils");
const dimensionCodec_1 = require("./dimensionCodec");
const server = function (serv, options) {
    serv.players ??= [];
    serv.uuidToPlayer = {};
    const startLatencyInterval = () => {
        serv.setInterval(() => {
            serv.bridge.player_info({
                action: {
                    update_latency: true,
                },
                data: serv.players.map(player => ({
                    uuid: player.uuid,
                    latency: player._client.latency,
                }))
            });
        }, 5000);
    };
    startLatencyInterval();
    serv._server.on('connection', client => {
        client.on('error', error => {
            serv.emit('clientError', client, error);
        });
        client.on('state', (now) => {
            if (now === 'configuration') {
                client.write('feature_flags', { features: ['minecraft:vanilla'] });
                client.write('select_known_packs', { packs: [] });
            }
        });
    });
    const patchClient = (client, player) => {
        client.oldAddListener ??= client.on.bind(client);
        client.patchedAddListener = (name, ...args) => {
            if (name !== 'packet') {
                const listener = args[0];
                client.oldAddListener(name, (...args) => {
                    if (args.length !== 1) {
                        listener(...args);
                    }
                    else {
                        // PATCHED PACKET EMIT
                        const data = args[0];
                        const catchErr = (err) => {
                            serv.emit('error', err, { type: 'fromPlayerPacket', name, data, player: player });
                        };
                        try {
                            listener(data)?.catch(catchErr);
                        }
                        catch (err) {
                            catchErr(err);
                        }
                    }
                });
            }
            else {
                client.oldAddListener(name, ...args);
            }
            serv.cleanupFunctions.push(() => client.removeListener(name, ...args));
        };
        client.on = client.patchedAddListener;
        client.addListener = client.patchedAddListener;
        const parseSerializer = () => {
            if (!player._client.serializer?.createPacketBuffer)
                return;
            const oldCreatePacketBuffer = player._client.serializer.createPacketBuffer.bind(player._client.serializer);
            // better errors dx
            player._client.serializer.createPacketBuffer = (packet) => {
                try {
                    // if (packet.name === 'set_slot') debugger
                    return oldCreatePacketBuffer(packet);
                }
                catch (e) {
                    // todo use general err
                    const error = new Error(`Error creating packet buffer for packet ${packet.name}: ${e} ${JSON.stringify(packet.params, null, 2)}`);
                    serv.emit('error', error, { type: 'toPlayerPacket', name: packet.name, data: packet.params, player: player });
                    return Buffer.alloc(0);
                }
            };
        };
        parseSerializer();
        player._client.on('state', (state) => {
            parseSerializer();
        });
    };
    const addPlayerShared = async (player) => {
        player.op = options['everybody-op'] ?? false;
        player.username = player._client.username;
        player.uuid = player._client.uuid;
        player.serv = serv;
        patchClient(player._client, player);
        for (const plugin of Object.values({ ...serv.modules, ...serv.plugins }))
            plugin.player?.(player, serv, options);
        serv.emit('newPlayer', player);
        player.emit('asap');
        player.on('move', () => {
            player.sendChunkWhenMove();
        });
    };
    // #region hot reload
    serv.on('pluginsReady', () => {
        // add players from old server
        for (const player of serv.players ?? []) {
            addPlayerShared(player);
            player.world = serv.overworld;
            player._unloadAllChunks();
            player.sendRestMap();
        }
    });
    // #endregion
    const playerJoined = async (client, assignProps) => {
        if (client.socket?.listeners && client.socket.listeners('end').length === 0)
            return; // TODO: should be fixed properly in nmp instead
        if (!serv.pluginsReady) {
            client.end('Server is still starting! Please wait before reconnecting.');
            return;
        }
        let player;
        try {
            player = serv.initEntity('player', null, serv.overworld, new vec3_1.Vec3(0, 0, 0));
            Object.assign(player, assignProps);
            Object.defineProperty(player, 'position', {
                get() {
                    throw new Error('Position of the player is not ready yet and is going to be restored (possibly) from playerdata or from world spawn point. Update or use it after player is ready (player.onReady promise is resolved).');
                },
                set(value) {
                    throw new Error('Position of the player is not ready yet and is going to be restored (possibly) from playerdata or from world spawn point. Update or use it after player is ready (player.onReady promise is resolved).');
                },
            });
            player._client = client;
            player.profileProperties = player._client.profile ? player._client.profile.properties : [];
            await addPlayerShared(player);
            await player.login();
            return player;
        }
        catch (err) {
            serv.emit('error', err, { type: 'playerLogin', player: player });
            client.end(`Internal server error during login phase: ${err.message}`);
        }
    };
    serv._addPlayer = playerJoined;
    if (serv.supportFeature('hasConfigurationState')) {
        serv._server.on('playerJoin', async (client) => {
            await playerJoined(client);
        });
    }
    else {
        serv._server.on('login', async (client) => {
            await playerJoined(client);
        });
    }
    serv.hashedSeed = [0, 0];
    serv.on('seed', (seed) => {
        const seedBuf = Buffer.allocUnsafe(8);
        seedBuf.writeBigInt64LE(BigInt(seed));
        const seedHash = crypto.createHash('sha256').update(seedBuf).digest().subarray(0, 8).readBigInt64LE();
        serv.hashedSeed = [Number(BigInt.asIntN(64, seedHash) < 0 ? -(BigInt.asUintN(32, (-seedHash) >> 32n) + 1n) : seedHash >> 32n), Number(BigInt.asIntN(32, seedHash & (2n ** 32n - 1n)))]; // convert BigInt to mcpc long
    });
};
exports.server = server;
const player = async function (player, serv, settings) {
    const Item = (0, prismarine_item_1.default)(settings.version);
    const mcData = serv.mcData;
    let playerData;
    player.stopChunkUpdates ??= false;
    player.setLoadingStatus = (text) => {
        player.emit('loadingStatus', text);
    };
    async function addPlayer() {
        player.type = 'player';
        player.crouching = false; // Needs added in prismarine-entity later
        player.getDisplayName = (location) => player.displayName ?? player.username;
        player.setLoadingStatus('Findig spawn point');
        player.setLoadingStatus('Reading player data');
        //@ts-ignore remove position only-getter
        delete player.position;
        playerData = await playerDat.read(player.uuid, async () => {
            // when data does not exist
            player.world = serv.overworld;
            await player.findSpawnPoint();
            return player.spawnPoint;
        }, settings.worldFolder ?? false, settings.useInMemoryStorage ?? true);
        Object.keys(playerData.player).forEach(k => { player[k] = playerData.player[k]; });
        await player.findSpawnPoint();
        // Set world based on saved dimension data, fallback to overworld
        const rawDimension = playerData?.player?.dimension;
        const savedDimension = typeof rawDimension === 'number' ? (rawDimension === -1 ? 'nether' : rawDimension === 1 ? 'end' : 'overworld') : String(rawDimension ?? 'overworld').replace(/^(minecraft|flyingsquid):/, '');
        player.world = (savedDimension === 'the_nether' || savedDimension === 'nether') ? serv.netherworld : (savedDimension === 'the_end' || savedDimension === 'end') ? serv.endworld : (serv.worlds[savedDimension] ?? serv.overworld);
        if (!player.disconnected) {
            // it's possible player gets kicked during login process ; don't add them to the server
            serv.players.push(player);
        }
        serv.uuidToPlayer[player.uuid] = player;
        player.loadedChunks = {};
        player.setLoadingStatus(null);
        player.emit('dataLoaded');
        player.makeReady(); // Resolve ready state when data is loaded
    }
    function updateInventory() {
        playerData.inventory.forEach((item) => {
            if (!item)
                return;
            const registry = mcData;
            const itemValue = item.id.value;
            const itemName = typeof itemValue === 'string' ? (0, utils_1.skipMcPrefix)(itemValue) : registry.itemsArray.find(item => item.id === itemValue)?.name;
            // todo how it can be block?
            const theItem = registry.itemsByName[itemName] || registry.blocksByName[itemName];
            // todo test with undefined values (need to preserve!)
            if (!theItem) {
                console.warn(`Failed to restore inventory slot. Unknown item ${itemName} (id in player ${player.username} inventory ${itemValue})`);
                return;
            }
            try {
                let newItem;
                // todo use supports
                if (mcData.version['<']('1.13'))
                    newItem = new Item(theItem.id, (item.Count ?? item.count)?.value ?? 1, (item.Damage ?? item.damage).value);
                else if (item.tag)
                    newItem = new Item(theItem.id, (item.Count ?? item.count)?.value ?? 1, item.tag);
                else
                    newItem = new Item(theItem.id, (item.Count ?? item.count)?.value ?? 1);
                const slot = convertInventorySlotId.fromNBT((item.Slot ?? item.slot).value);
                player.inventory.updateSlot(slot, (0, itemComponents_1.loadComponents)(newItem, item));
            }
            catch (err) {
                console.warn(`Failed to restore inventory slot. Error while restoring item ${itemName} (id in player ${player.username} inventory ${itemValue})`, err);
            }
        });
        player.loadEnderChest?.(playerData.enderItems ?? []);
        player.inventoryLoaded = true;
        // Vanilla: a new survival player starts with an empty inventory (no starter items)
        const pearls = settings.startingPearls ?? 0;
        if (playerData.new && player.gameMode === 0 && pearls && !player.isFake && mcData.itemsByName.ender_pearl) {
            player.inventory.updateSlot(36, new Item(mcData.itemsByName.ender_pearl.id, Math.min(+pearls, mcData.itemsByName.ender_pearl.stackSize ?? 16)));
        }
        player._client.write('held_item_slot', {
            slot: player.heldItemSlot
        });
    }
    function sendLogin() {
        const MAX_HEIGHT = serv.supportFeature('tallWorld') ? 384 : 256;
        // send init data so client will start rendering world
        const viewDistance = (settings['view-distance'] ??= 8);
        const dimensionCodec = (0, dimensionCodec_1.getDimensionCodec)(MAX_HEIGHT, serv.supportFeature('dimensionDataIsAvailable'), settings.version);
        // const dimensionCodec = serv.mcData.loginPacket.dimensionCodec
        // 1.20.2+: dimension, level name and game mode of the world the player is in (a player saved in the nether joins the nether)
        const worldState = serv.mcData.loginPacket?.worldState
            ? serv.worldState(player.world ?? serv.overworld, player.gameMode, player.prevGameMode)
            : undefined;
        player._client.write('login', {
            ...serv.mcData.loginPacket, // for new fields
            ...(worldState ? { worldState } : {}),
            entityId: player.id,
            isHardcore: Boolean(serv.hardcore),
            gameMode: player.gameMode,
            previousGameMode: player.prevGameMode,
            worldNames: Object.values(serv.dimensionNames),
            dimensionCodec,
            levelType: 'default',
            worldType: 'minecraft:overworld',
            // a player saved in the nether / end / another world joins that world (before, the client was always told "overworld" and got chunks of another dimension)
            ...(player.world && player.world !== serv.overworld ? serv.worldClientInfo(player.world) : {
                worldName: serv.dimensionNames[0],
                dimension: serv.supportFeature('dimensionIsAString') ? serv.dimensionNames[0] : serv.supportFeature('dimensionIsAnInt') ? 0 : dimensionCodec_1.dimensionOverworld
            }),
            hashedSeed: serv.hashedSeed,
            difficulty: serv.difficulty,
            viewDistance,
            simulationDistance: viewDistance,
            portalCooldown: 0,
            reducedDebugInfo: false,
            maxPlayers: Math.min(255, serv._server.maxPlayers),
            enableRespawnScreen: true,
            isDebug: false,
            isFlat: settings.generation?.name === 'superflat',
            enforcesSecureChat: serv._server.options?.enforcesSecureChat
        });
        player.emit('login');
        if (serv.supportFeature('difficultySentSeparately')) {
            player._client.write('difficulty', {
                difficulty: serv.difficulty,
                difficultyLocked: false
            });
        }
    }
    const getXYPos = (pos) => {
        return new vec3_1.Vec3(pos.x, 0, pos.z);
    };
    player.sendChunkWhenMove = () => {
        if (player.stopChunkUpdates) {
            return;
        }
        if (!player.lastPositionChunkUpdated) {
            return;
        }
        if (getXYPos(player.position).distanceTo(getXYPos(player.lastPositionChunkUpdated)) > 16) {
            player.sendRestMap();
        }
        if (!serv.supportFeature('updateViewPosition')) {
            return;
        }
        const chunkX = Math.floor(player.position.x / 16);
        const chunkZ = Math.floor(player.position.z / 16);
        const lastChunkX = Math.floor(player.lastPositionPlayersUpdated.x / 16);
        const lastChunkZ = Math.floor(player.lastPositionPlayersUpdated.z / 16);
        if (chunkX !== lastChunkX || chunkZ !== lastChunkZ) {
            player._client.write('update_view_position', {
                chunkX,
                chunkZ
            });
        }
    };
    function updateTime() {
        player.sendTime();
    }
    player.setGameMode = (gameMode) => {
        if (gameMode !== player.gameMode)
            player.prevGameMode = player.gameMode;
        player.gameMode = gameMode;
        // the client stops flying without telling: a player who flew in creative never took fall damage in survival after that
        if (gameMode === 0 || gameMode === 2)
            player.flying = 0;
        player._client.write('game_state_change', {
            reason: 3,
            gameMode: player.gameMode
        });
        serv.bridge.player_info({
            action: {
                update_game_mode: true,
            },
            data: [{
                    uuid: player.uuid,
                    gamemode: player.gameMode
                }]
        });
        player.sendAbilities();
    };
    function fillTabList() {
        serv.bridge.player_info({
            action: {
                add_player: true,
                initialize_chat: true,
                update_listed: true,
                update_latency: true,
                update_display_name: true,
                update_hat: true,
                update_list_order: true,
                update_game_mode: true,
            },
            data: [{
                    uuid: player.uuid,
                    player: {
                        name: player.getDisplayName('tab'),
                        properties: player.profileProperties,
                    },
                    gamemode: player.gameMode,
                    latency: player._client.latency,
                    displayName: undefined,
                    chatSession: undefined,
                    listed: 1,
                    listPriority: 0,
                    showHat: false,
                }]
        });
        player.bridge.player_info({
            action: {
                add_player: true,
                initialize_chat: true,
                update_game_mode: true,
                update_listed: true,
                update_latency: true,
                update_display_name: true,
                update_hat: true,
                update_list_order: true
            },
            data: serv.players.map((otherPlayer) => ({
                uuid: otherPlayer.uuid,
                player: {
                    name: otherPlayer.getDisplayName('tab'),
                    properties: otherPlayer.profileProperties,
                },
                gamemode: otherPlayer.gameMode,
                latency: otherPlayer._client.latency,
                displayName: undefined,
                chatSession: undefined,
                listed: 1,
                listPriority: 0,
                showHat: false,
            }))
        });
    }
    function announceJoin() {
        serv.broadcast(serv.color.yellow + player.getDisplayName('chat') + ' joined the game.');
        player.emit('connected');
    }
    player.waitPlayerLogin = () => {
        const events = ['flying', 'look', 'position_look', 'position'];
        return new Promise(function (resolve) {
            const listener = () => {
                events.map(event => player._client.removeListener(event, listener));
                resolve();
            };
            events.map(event => player._client.on(event, listener));
        });
    };
    const sendWorldInfo = () => {
        player._client.write('update_view_distance', {
            viewDistance: settings['view-distance']
        });
        // todo cleanup
        if (+settings.version.split('.')[1] >= 18) {
            player._client.write('simulation_distance', {
                distance: settings['view-distance']
            });
        }
        if (serv.supportFeature('updateViewPosition')) {
            player._client.write('update_view_position', {
                chunkX: 0,
                chunkZ: 0
            });
        }
        const worldBorder = settings['worldBorder']?.radius; /*  ?? 250_000 */
        // todo still need to be supported
        if (worldBorder) {
            if (+settings.version.split('.')[1] >= 17) {
                player._client.write('initialize_world_border', {
                    x: 0,
                    z: 0,
                    oldDiameter: worldBorder * 2,
                    newDiameter: worldBorder * 2,
                    speed: 0,
                    portalTeleportBoundary: worldBorder,
                    warningBlocks: 5,
                    warningTime: 15
                });
            }
        }
    };
    player.login = async () => {
        if (serv.uuidToPlayer[player.uuid]) {
            player.kick('You are already connected');
            return;
        }
        if (serv.bannedPlayers[player.uuid]) {
            player.kick(serv.bannedPlayers[player.uuid].reason);
            return;
        }
        if (serv.bannedIPs[player._client.socket?.remoteAddress]) {
            player.kick(serv.bannedIPs[player._client.socket?.remoteAddress].reason);
            return;
        }
        await addPlayer();
        sendLogin();
        player.sendSpawnPosition();
        player.sendSelfPosition(false);
        player.sendAbilities();
        sendWorldInfo();
        if (!settings.noInitialChunksSend) {
            const distance = settings['view-distance'];
            player.setLoadingStatus(`Getting initial chunks (distance = ${distance})`);
            await player.sendMap();
        }
        player.setLoadingStatus(null);
        player.setXp(player.xp);
        updateInventory();
        updateTime();
        fillTabList();
        player.updateAndSpawn();
        announceJoin();
        // mineflayer emits spawn event on health update so it needs to be done as last step
        player.updateHealth(player.health);
        player.emit('spawned');
        if (!player.isFake) {
            await player.waitPlayerLogin();
        }
        player.sendRestMap();
        if (playerData.new) { // otherwise we skip unnecessary fs operation
            player.save();
        }
    };
};
exports.player = player;
