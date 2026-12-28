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
exports.usedServerPathsV1 = exports.player = exports.server = void 0;
const generatorForWorldHeight_1 = require("../generatorForWorldHeight");
const node_gzip_1 = require("node-gzip");
const prismarine_nbt_1 = __importDefault(require("prismarine-nbt"));
const util_1 = require("util");
const fs_1 = __importDefault(require("fs"));
const prismarine_provider_anvil_1 = require("prismarine-provider-anvil");
const playerDat = __importStar(require("../playerDat"));
const prismarine_world_1 = __importDefault(require("prismarine-world"));
const prismarine_chunk_1 = __importDefault(require("prismarine-chunk"));
const prismarine_registry_1 = __importDefault(require("prismarine-registry"));
const generations_1 = __importDefault(require("../generations"));
const dimensionCodec_1 = require("./dimensionCodec");
const biomeFix_1 = require("../worldGenerations/biomeFix");
const presets_1 = require("../worldGenerations/presets");
const template_1 = require("../worldGenerations/template");
const vec3_1 = require("vec3");
const user_error_1 = __importDefault(require("../user_error"));
const utils_1 = require("../../utils");
const levelDat_1 = require("../../levelDat");
const blockRenames_1 = require("../../blockRenames");
const random_1 = require("minecraft-worldgen/dist/rng/random");
const fsStat = (0, util_1.promisify)(fs_1.default.stat);
const fsMkdir = (0, util_1.promisify)(fs_1.default.mkdir);
const server = async function (serv, options) {
    const { version, worldSaveVersion: _worldSaveVersion, worldFolder, noWorldRegion, generation: _generation } = options;
    let generation = _generation ?? { name: 'noise', options: {} };
    if (generation.name === 'flat') {
        generation.name = 'superflat';
    }
    if (generation.name === 'default' || generation.name === 'diamond_square') {
        generation.name = 'noise';
    }
    // Detect world type from level.dat
    if (worldFolder && !noWorldRegion) {
        try {
            const levelData = await prismarine_provider_anvil_1.level.readLevel(worldFolder + '/level.dat');
            serv.levelData = levelData;
            if (options.gameMode === undefined && levelData.GameType !== undefined)
                serv.gameMode = levelData.GameType;
            if (options.difficulty === undefined && levelData.Difficulty !== undefined)
                serv.difficulty = levelData.Difficulty;
            if (options.hardcore === undefined && levelData.hardcore !== undefined) {
                serv.hardcore = Boolean(levelData.hardcore);
                if (serv.hardcore)
                    serv.difficulty = 3;
            }
            if (levelData.WorldGenSettings) {
                for (const [key, value] of Object.entries(levelData.WorldGenSettings.dimensions)) {
                    if (key.slice('minecraft:') === 'overworld') {
                        if (value.generator.type === 'flat') {
                            generation.name = 'superflat';
                        }
                        break;
                    }
                }
            }
            if (levelData.generatorName) {
                if (levelData.generatorName === 'flat') {
                    generation.name = 'superflat';
                }
                else if (levelData.generatorName === 'default' || levelData.generatorName === 'diamond_square') {
                    generation.name = 'noise';
                }
                else if ((0, presets_1.isNoisePreset)(levelData.generatorName)) {
                    generation = { ...generation, name: 'noise', options: { ...generation.options, preset: levelData.generatorName } };
                }
                else if (generations_1.default[levelData.generatorName]) {
                    generation.name = levelData.generatorName;
                }
                else {
                    console.warn(`Unsupported world chunks generator type: ${levelData.generatorName}`);
                    generation.name = 'noise';
                }
            }
        }
        catch (err) {
            // If level.dat read fails, use default generation
        }
    }
    generation.options ??= {};
    generation.options.worldHeight = serv.supportFeature('tallWorld') ? 384 : 256;
    generation.options.minY = serv.supportFeature('tallWorld') ? -64 : 0;
    const requestedGenerator = generation.name;
    generation.name = (0, generatorForWorldHeight_1.generatorForWorldHeight)(generation.name, generation.options.minY, generation.options.worldHeight);
    if (generation.name !== requestedGenerator) {
        console.warn(`The ${requestedGenerator} generator builds 1.18+ worlds only, using the ${generation.name} generator for ${version}: saved chunks load as they are, new ones are empty`);
    }
    levelDatWriter(serv, options);
    const World = (0, prismarine_world_1.default)(version);
    const registry = (0, prismarine_registry_1.default)(version);
    const worldSaveVersion = _worldSaveVersion ?? version;
    const Anvil = worldFolder ? (0, prismarine_provider_anvil_1.Anvil)(worldSaveVersion) : undefined;
    const newSeed = (0, random_1.parseWorldSeed)(serv.seed ?? generation.options.seed);
    const worldsFile = worldFolder && !noWorldRegion ? `${worldFolder}/flyingsquid-worlds.json` : undefined;
    // read (async fs: browser file systems have no sync calls) before any world is created, creating worlds rewrites the file; no await may be added between the
    // `setTimeout(() => serv.writeLevelDat())` below and the end of this module (it would run before the seed exists)
    const savedSpecs = await (async () => { try {
        return worldsFile ? JSON.parse(await fs_1.default.promises.readFile(worldsFile, 'utf8')) : [];
    }
    catch {
        return [];
    } })();
    let seed;
    let regionFolder;
    if (worldFolder && !noWorldRegion) {
        regionFolder = worldFolder + '/region';
        try {
            await fsStat(regionFolder);
        }
        catch (err) {
            await fsMkdir(regionFolder, { recursive: true });
        }
        try {
            // destruct SpawnY, SpawnX, SpawnZ
            const { SpawnY, SpawnX, SpawnZ } = serv.levelData ?? {};
            if ([SpawnY, SpawnX, SpawnZ].every(x => x !== undefined)) {
                serv.spawnPoint ??= new vec3_1.Vec3(SpawnX, SpawnY, SpawnZ);
            }
            seed = (0, random_1.seedFromLevelDat)(serv.levelData?.RandomSeed) ?? newSeed;
            if (serv.levelData?.Version?.Name !== worldSaveVersion) {
                console.warn(`World save version mismatch: you select: ${worldSaveVersion} actual stored: ${serv.levelData?.Version?.Name}`);
            }
            if (!serv.time && serv.levelData?.DayTime)
                serv.time = (0, levelDat_1.longArrayToNumber)(serv.levelData?.DayTime);
            const parseBool = (x, defValue) => x ? x === 'false' : defValue;
            // RESTORE GAMERULES
            serv.doDaylightCycle = parseBool(serv.levelData?.GameRules?.doDaylightCycle, serv.doDaylightCycle);
        }
        catch (err) {
            seed = newSeed;
            setTimeout(() => {
                serv.writeLevelDat();
            });
        }
    }
    else {
        seed = newSeed;
    }
    const generationOptions = {
        ...generation.options,
        seed,
        version,
        getRenamedData: blockRenames_1.getRenamedData,
        baseY: options.baseY
    };
    serv.emit('seed', generationOptions.seed);
    const patchWorld = (world) => {
        world['min_y'] = generation.options.minY;
        world['height'] = generation.options.worldHeight;
    };
    /**
     * `World#getColumn` (prismarine-world) does `await Promise.resolve()` and only then checks
     * `this.columns[key]` before deciding to invoke the chunk generator. If two callers ask for the
     * same chunk before either has reached that point — e.g. our own world-gen code writing custom
     * blocks into a spawn-adjacent chunk racing the player's own chunk-loading requesting the same
     * chunk — BOTH calls see no cached column and BOTH invoke the generator. Whichever `setColumn`
     * resolves last silently replaces `this.columns[key]`, discarding any edits already made to the
     * other (now-orphaned) chunk instance. This wraps `getColumn` so concurrent requests for the same
     * (chunkX, chunkZ) share a single in-flight generation instead of racing.
     */
    const dedupeGetColumn = (world) => {
        // prismarine-world stores whatever the chunk generator returned: an async generator (noise) would leave a Promise in `columns`, which then reaches the Anvil
        // storage (toNBT(Promise): "Cannot convert undefined or null to object") and nothing is ever saved. Store the resolved chunk.
        const originalSetColumn = world.setColumn.bind(world);
        world.setColumn = async (chunkX, chunkZ, chunk, save) => originalSetColumn(chunkX, chunkZ, await chunk, save);
        const pending = new Map();
        const original = world.getColumn.bind(world);
        world.getColumn = (chunkX, chunkZ) => {
            const loaded = world.getLoadedColumn(chunkX, chunkZ);
            if (loaded)
                return Promise.resolve(loaded);
            const key = `${chunkX},${chunkZ}`;
            const existing = pending.get(key);
            if (existing)
                return existing;
            const promise = Promise.resolve(original(chunkX, chunkZ)).finally(() => {
                pending.delete(key);
            });
            pending.set(key, promise);
            return promise;
        };
    };
    const generationModule = generations_1.default[generation.name] ? generations_1.default[generation.name] : require(generation.name);
    const genOpts = generation.options;
    const templateStr = typeof options.chunkTemplate === 'string' ? options.chunkTemplate
        : typeof genOpts.chunkTemplate === 'string' ? genOpts.chunkTemplate
            : undefined;
    const templateBlockMap = options.blockMap ?? genOpts.blockMap;
    const originalGenerator = templateStr !== undefined
        ? (0, template_1.makeTemplateGenerator)(templateStr, generationOptions, templateBlockMap)
        : generationModule(generationOptions);
    if (templateStr !== undefined) {
        serv.spawnPoint = (0, template_1.getTemplateSpawnPoint)(generationOptions);
    }
    serv.overworldOriginalGenerator = originalGenerator;
    serv.overworld = new World((chunkX, chunkZ) => {
        return serv.overworldGeneratorOverride ? serv.overworldGeneratorOverride(chunkX, chunkZ, generationOptions) : originalGenerator(chunkX, chunkZ, generationOptions);
    }, regionFolder === undefined || !Anvil ? null : new Anvil(regionFolder), options.savingInterval);
    serv.overworld.seed = serv.seed = generationOptions.seed;
    serv.overworld.generatorName = generation.name;
    serv.overworld.strongholds = originalGenerator.strongholds;
    serv.overworld.spawnPosition = originalGenerator.spawnPosition;
    patchWorld(serv.overworld);
    dedupeGetColumn(serv.overworld);
    // ---- world registry (Multiverse-style): any number of worlds; each has an environment (= client dimension type) and a generator
    const ENV_DIMENSION = { normal: 0, nether: -1, end: 1 };
    const ENV_NOISE_DIM = { normal: 'overworld', nether: 'nether', end: 'end' };
    const baseGeneratorName = generation.name;
    const ChunkClass = (0, prismarine_chunk_1.default)(version);
    /** per-world Anvil storage: nether `DIM-1`, end `DIM1`, other worlds `dimensions/flyingsquid/<name>`. Chunks of non-overworld sizes are converted on load (Anvil always yields -64..320 columns). */
    const regionDirOf = (name, environment) => !worldFolder || noWorldRegion ? undefined
        : name === 'nether' && environment === 'nether' ? `${worldFolder}/DIM-1/region`
            : name === 'end' && environment === 'end' ? `${worldFolder}/DIM1/region`
                : `${worldFolder}/dimensions/flyingsquid/${name}/region`;
    /** deletes the saved chunks of an extra world (used when a world is regenerated from another recipe) */
    serv.deleteWorldData = (name) => {
        const dir = regionDirOf(name, 'normal');
        if (dir)
            try {
                fs_1.default.rmSync(dir, { recursive: true, force: true });
            }
            catch (e) {
                serv.warn(`Could not delete saved chunks of '${name}': ${e.message}`);
            }
    };
    const storageFor = (name, environment, minY, height) => {
        if (!worldFolder || noWorldRegion || !Anvil)
            return null;
        const dir = regionDirOf(name, environment);
        // browser file systems (IndexedDB) only have the async fs calls: the directory is created before the first load / save instead of synchronously here
        const ready = fsMkdir(dir, { recursive: true }).then(() => true, async () => {
            const exists = await fsStat(dir).then(() => true, () => false);
            if (!exists)
                serv.warn?.(`No storage for world '${name}' (cannot create ${dir}); it will not be saved`);
            return exists;
        });
        const anvil = new Anvil(dir);
        const sameSize = minY === generation.options.minY && height === generation.options.worldHeight;
        return {
            save: async (x, z, chunk) => { if (await ready)
                await anvil.save(x, z, chunk); },
            load: async (x, z) => {
                if (!await ready)
                    return null;
                const c = await anvil.load(x, z);
                if (!c || sameSize || (c.minY === minY && c.worldHeight === height))
                    return c;
                const out = (0, biomeFix_1.fixSetBiome)(new ChunkClass({ minY, worldHeight: height }));
                const pos = new vec3_1.Vec3(0, 0, 0);
                for (let y = Math.max(minY, c.minY); y < Math.min(minY + height, c.minY + c.worldHeight); y++) {
                    pos.y = y;
                    for (let zz = 0; zz < 16; zz++) {
                        pos.z = zz;
                        for (let xx = 0; xx < 16; xx++) {
                            pos.x = xx;
                            const id = c.getBlockStateId(pos);
                            if (id !== 0)
                                out.setBlockStateId(pos, id);
                            out.setSkyLight(pos, 15);
                            out.setBlockLight(pos, 15);
                            if ((y & 3) === 0 && (xx & 3) === 0 && (zz & 3) === 0)
                                out.setBiome(pos, c.getBiome(pos));
                        }
                    }
                }
                for (const [key, entity] of Object.entries(c.blockEntities ?? {})) {
                    const y = Number(key.split(',')[1]);
                    if (y >= minY && y < minY + height)
                        out.blockEntities[key] = entity;
                }
                return out;
            }
        };
    };
    let loadingSaved = true;
    const saveWorldSpecs = () => {
        if (loadingSaved)
            return;
        if (!worldsFile)
            return;
        const extra = Object.values(serv.worldSpecs).filter(sp => !['overworld', 'nether', 'end'].includes(sp.name));
        fs_1.default.promises.writeFile(worldsFile, JSON.stringify(extra, (_k, v) => typeof v === 'bigint' ? v.toString() : v, 2)).catch((e) => serv.warn('Could not save worlds: ' + e.message));
    };
    const createWorld = (spec) => {
        if (serv.worlds[spec.name])
            throw new user_error_1.default(`World '${spec.name}' already exists`);
        const environment = spec.environment ?? 'normal';
        if (!(environment in ENV_DIMENSION))
            throw new user_error_1.default(`Unknown environment '${environment}' (normal | nether | end)`);
        // default generator: the server's generator for the overworld; the noise generator also builds nether / end, others fall back to the simple ones
        const genName = spec.generator ?? (environment === 'normal' || baseGeneratorName === 'noise' ? baseGeneratorName : environment === 'nether' ? 'nether' : 'empty');
        const module = generations_1.default[genName] ?? require(genName);
        const worldSeed = spec.seed === undefined ? generationOptions.seed : (0, random_1.parseWorldSeed)(spec.seed);
        const tall = environment === 'normal';
        const opts = {
            ...generationOptions,
            ...spec.options,
            seed: worldSeed,
            dimension: ENV_NOISE_DIM[environment],
            preset: spec.preset,
            recipe: spec.recipe,
            minY: tall ? generation.options.minY : 0,
            worldHeight: tall ? generation.options.worldHeight : 256
        };
        const generator = module(opts);
        const world = new World(generator, storageFor(spec.name, environment, opts.minY, opts.worldHeight), options.savingInterval);
        world['min_y'] = opts.minY;
        world.disposeGenerator = generator?.dispose;
        world.strongholds = generator?.strongholds;
        world.spawnPosition = generator?.spawnPosition;
        world['height'] = opts.worldHeight;
        dedupeGetColumn(world);
        world.seed = worldSeed;
        world.generatorName = genName;
        world.environment = environment;
        world.dimensionId = ENV_DIMENSION[environment];
        world.worldName = spec.name;
        world.blockEntityData = {};
        world.portals = [];
        serv.blockData.watch(world);
        serv.worlds[spec.name] = world;
        serv.worldSpecs[spec.name] = { ...spec, environment, generator: genName };
        saveWorldSpecs();
        serv.emit('worldCreated', world);
        return world;
    };
    serv.worldSpecs = {};
    serv.worlds = { overworld: serv.overworld };
    serv.overworld.environment = 'normal';
    serv.overworld.dimensionId = 0;
    serv.overworld.worldName = 'overworld';
    serv.worldSpecs.overworld = { name: 'overworld', environment: 'normal', generator: generation.name, seed: generationOptions.seed, preset: generationOptions.preset };
    serv.createWorld = createWorld;
    serv.netherworld = createWorld({ name: 'nether', environment: 'nether' });
    serv.endworld = createWorld({ name: 'end', environment: 'end' });
    // worlds created at runtime (/mv create) in an earlier session, then the ones declared in the options
    for (const spec of [...savedSpecs, ...(options.worlds ?? [])]) {
        if (serv.worlds[spec.name])
            continue;
        try {
            createWorld(spec);
        }
        catch (e) {
            serv.warn(`Could not create world '${spec.name}': ${e.message}`);
        }
    }
    loadingSaved = false;
    saveWorldSpecs();
    serv.removeWorld = async (name) => {
        const world = serv.worlds[name];
        if (!world)
            throw new user_error_1.default(`World '${name}' does not exist`);
        if (world === serv.overworld || world === serv.netherworld || world === serv.endworld)
            throw new user_error_1.default(`World '${name}' is a core world and cannot be removed`);
        for (const player of serv.players.filter(p => p.world === world)) {
            await player.changeWorld(serv.overworld, { dimension: 0 });
        }
        world.stopSaving();
        try {
            await world.disposeGenerator?.();
        }
        catch { }
        delete serv.worlds[name];
        delete serv.worldSpecs[name];
        saveWorldSpecs();
        serv.emit('worldRemoved', name);
    };
    serv.dimensionNames = {
        '-1': 'minecraft:the_nether',
        0: 'minecraft:overworld',
        1: 'minecraft:the_end'
    };
    /** `dimension` / `worldName` fields of the login and respawn packets for a world (custom worlds get their own level identifier so the client rebuilds its level) */
    serv.worldClientInfo = (world, dimension = world?.dimensionId ?? 0) => ({
        dimension: serv.supportFeature('dimensionIsAString') ? serv.dimensionNames[dimension || 0] : serv.supportFeature('dimensionIsAnInt') ? dimension || 0 : (0, dimensionCodec_1.dimensionNbt)(dimension || 0),
        worldName: ['overworld', 'nether', 'end'].includes(world?.worldName) || !world?.worldName ? serv.dimensionNames[dimension || 0] : `flyingsquid:${world.worldName.toLowerCase()}`
    });
    /**
     * `worldState` (protocol `SpawnInfo`) of the login and respawn packets since 1.20.2: the dimension is an index into the `minecraft:dimension_type` registry the client has,
     * the name is the level identifier. Without it the client never switches dimension (the respawn packet cannot even be written) and then fails on the chunks of the new one.
     */
    serv.worldState = (world, gameMode, previousGameMode, dimension = world?.dimensionId ?? 0) => {
        const typeName = dimension === -1 ? 'minecraft:the_nether' : dimension === 1 ? 'minecraft:the_end' : 'minecraft:overworld';
        const entries = serv.mcData.loginPacket?.dimensionCodec?.['minecraft:dimension_type']?.entries;
        const index = Math.max(0, entries?.findIndex(e => e.key === typeName) ?? 0);
        return {
            dimension: index,
            name: serv.worldClientInfo(world, dimension).worldName,
            hashedSeed: serv.hashedSeed,
            gamemode: { 0: 'survival', 1: 'creative', 2: 'adventure', 3: 'spectator' }[gameMode] ?? 'survival',
            previousGamemode: previousGameMode ?? 255,
            isDebug: false,
            isFlat: false,
            death: undefined,
            portalCooldown: 0,
            seaLevel: dimension === -1 ? 32 : dimension === 1 ? 0 : 63
        };
    };
    serv.overworld.blockEntityData = {};
    serv.overworld.portals = [];
    serv.blockData.watch(serv.overworld);
    serv.pregenWorld = (world, size = 3) => {
        const promises = [];
        for (let x = -size; x < size; x++) {
            for (let z = -size; z < size; z++) {
                promises.push(world.getColumn(x, z));
            }
        }
        return Promise.all(promises);
    };
    /** events of changed blocks. When a listener changes more blocks, theirs come after it: a long chain of them is no deep recursion */
    const events = [];
    let telling = false;
    const tell = (event) => {
        events.push(event);
        if (telling)
            return;
        telling = true;
        const errors = [];
        for (let next; (next = events.shift());)
            try {
                next();
            }
            catch (err) {
                errors.push(err);
            }
        telling = false;
        if (errors.length)
            throw errors[0];
    };
    serv.writeBlock = async (world, position, stateId, cause) => {
        const at = position.floored(), local = new vec3_1.Vec3(at.x & 15, at.y, at.z & 15);
        // no `await` for a loaded chunk: whoever reads the block next finds the new one
        const column = world.getLoadedColumnAt(at) ?? await world.getColumnAt(at);
        const before = column.getBlock(local);
        column.setBlockStateId(local, stateId);
        const after = column.getBlock(local);
        world.saveAt(at);
        serv.blockData.update(world, at, cause);
        tell(() => world._emitBlockUpdate(before, after, at));
    };
    serv.setBlock = async (world, position, stateId, cause) => {
        serv.players
            .filter(p => p.world === world)
            .forEach(player => player.sendBlock(position, stateId));
        await serv.writeBlock(world, position, stateId, cause);
        if (stateId === 0)
            serv.notifyNeighborsOfStateChange(world, position, serv.tickCount, serv.tickCount, true);
        else
            serv.updateBlock(world, position, serv.tickCount, serv.tickCount, true);
    };
    if (serv.supportFeature('theFlattening')) {
        serv.setBlockType = async (world, position, id) => {
            serv.setBlock(world, position, registry.blocks[id].minStateId);
        };
    }
    else {
        serv.setBlockType = async (world, position, id) => {
            serv.setBlock(world, position, id << 4);
        };
    }
    serv.setBlockAction = async (world, position, actionId, actionParam) => {
        const location = new vec3_1.Vec3(position.x, position.y, position.z);
        const blockType = await world.getBlockType(location);
        serv.players
            .filter(p => p.world === world)
            .forEach(player => player.sendBlockAction(position, actionId, actionParam, blockType));
    };
    serv.chunksUsed = {};
    // chunk usage is counted per world: the same chunk coordinates in the nether and the overworld are different chunks
    const usedKey = (world, id) => `${world?.worldName ?? 'overworld'}:${id}`;
    serv._finishPlayerChunkLoading = (chunkX, chunkZ, player) => {
        const id = chunkX + ',' + chunkZ;
        if (player.loadedChunks[id])
            return;
        const key = usedKey(player.world, id);
        if (!serv.chunksUsed[key]) {
            serv.chunksUsed[key] = 0;
        }
        serv.chunksUsed[key]++;
        player.loadedChunks[id] = true;
    };
    serv._unloadPlayerChunk = (chunkX, chunkZ, player) => {
        const id = chunkX + ',' + chunkZ;
        const key = usedKey(player.world, id);
        delete player.loadedChunks[id];
        if (serv.chunksUsed[key] > 0) {
            serv.chunksUsed[key]--;
        }
        if (!serv.chunksUsed[key] && player.world.storageProvider) {
            // Never delete chunks when we do not have a storage provider! They will be lost
            player.world.unloadColumn(chunkX, chunkZ);
            return true;
        }
        return false;
    };
    // serv.pregenWorld(serv.overworld).then(() => serv.info('Pre-Generated Overworld'));
    // serv.pregenWorld(serv.netherworld).then(() => serv.info('Pre-Generated Nether'));
    serv.commands.add({
        base: 'changeworld',
        info: 'to change world',
        usage: '/changeworld <world> (overworld | nether | end | any world created with /mv create)',
        tab: ['world'],
        onlyPlayer: true,
        op: true,
        action(name, ctx) {
            const world = serv.worlds[String(name).trim()];
            if (!world)
                throw new user_error_1.default(`Unknown world '${name}'. Worlds: ${Object.keys(serv.worlds).join(', ')}`);
            return ctx.player.changeWorld(world, { dimension: world.dimensionId });
        }
    });
    serv.commands.add({
        base: 'seed',
        info: 'Get world\'s seed',
        usage: '/seed',
        tab: [],
        action(data, ctx) {
            const world = ctx.player?.world ?? serv.overworld;
            // todo need concept of command output
            const message = `Seed: ${world.seed}`;
            return message;
        },
    });
    serv.savePlayersSingleplayer = async () => {
        if (!worldFolder)
            return;
        const savedData = await serv.players[0].save();
        if (!savedData)
            return;
        // if we ever support level.dat saving this function needs to be changed i guess
        const levelDatContent = await fs_1.default.promises.readFile(worldFolder + '/level.dat');
        const { parsed } = await prismarine_nbt_1.default.parse(levelDatContent);
        //@ts-ignore
        parsed.value.Data.value.Player = savedData;
        const newDataCompressed = await (0, node_gzip_1.gzip)(prismarine_nbt_1.default.writeUncompressed(parsed));
        await fs_1.default.promises.writeFile(worldFolder + '/level.dat', newDataCompressed);
        await Promise.all(serv.players.slice(1).map(async (player) => player.save()));
    };
    // serv.commands.add({
    //   base: 'data',
    //   info: 'Gets, merges, modifies and removes block entity and entity NBT data',
    //   usage: '/data',
    //   parse(string, ctx) {
    //     const [action, action2, arg3] = string.split(' ')
    //     return {
    //       action,
    //       action2,
    //       arg3
    //     }
    //   },
    //   action(data, ctx) {
    //   },
    // })
    serv.commands.add({
        // temp
        base: 'setdata',
        info: 'Set entity data - for testing',
        usage: '/setdata',
        op: true,
        tab: [
            'blockX', 'blockY', 'blockZ'
        ],
        parse(string, ctx) {
            return string.split(' ');
        },
        async action(data, ctx) {
            const [blockX, blockY, blockZ, ..._data] = data;
            const dataString = _data.join(' ');
            const pos = new vec3_1.Vec3(+blockX, +blockY, +blockZ);
            const block = await ctx.player.world.getBlock(pos);
            if (block.name !== 'command_block')
                return;
            const key = `${pos.x},${pos.y},${pos.z}`;
            //@ts-ignore
            const { blockEntities, setBlock } = await ctx.player.world.getColumnAt(pos);
            blockEntities[key] ??= {
                name: '',
                value: {}
            };
            blockEntities[key].value ??= {
                id: { type: 'string', value: 'command_block' },
                Command: { type: 'string', value: '' },
                auto: { type: 'byte', value: 0 },
                powered: { type: 'byte', value: 0 },
                conditionMet: { type: 'byte', value: 0 },
                UpdateLastExecution: { type: 'byte', value: 0 },
                LastExecution: { type: 'long', value: 0 },
                LastOutput: { type: 'string', value: '' },
                TrackOutput: { type: 'byte', value: 0 },
                SuccessCount: { type: 'int', value: 0 },
                CustomName: { type: 'string', value: '' },
                color: { type: 'string', value: 'white' },
                x: { type: 'int', value: pos.x },
                y: { type: 'int', value: pos.y },
                z: { type: 'int', value: pos.z },
            };
            blockEntities[key].value.Command = { type: 'string', value: dataString };
            ctx.player.world.blockEntityData[key] = blockEntities[key];
        },
    });
    if (!worldFolder) {
        serv.writeLevelDat();
    }
    else if (!noWorldRegion && !serv.levelData) {
        // a new world folder: write level.dat right away. It used to appear only with the first autosave (60 s), a world closed earlier had chunks but no level.dat
        // and was listed as broken (and not loadable) by the web client.
        setTimeout(() => { serv.writeLevelDat().catch((e) => serv.warn(`Could not write level.dat: ${e.message}`)); });
    }
    console.log('worlds init done');
    // Periodic autosave: world and all players
    const autosaveMs = options.savingInterval === false ? 0 : (typeof options.savingInterval === 'number' ? options.savingInterval : 60_000);
    if (autosaveMs > 0 && options.worldFolder) {
        let lastBroadcastTs = 0;
        const doAutosave = async () => {
            try {
                // Save level.dat if needed
                await serv.writeLevelDat();
                await serv.savePortals?.();
                // Save worlds if backend supports it
                // prismarine-world saves chunks automatically when constructed with anvil; here we ensure flush via stop/start
                // Save players
                await Promise.allSettled(serv.players.map(p => p.save()));
                // Also flush JSON player stores if the database module is loaded
                await serv.saveAllPlayerDataToDisk?.();
                // Broadcast a single "Server saved" message (no spam more than once per interval)
                const now = Date.now();
                if (now - lastBroadcastTs > autosaveMs - 10_000 && options.broadcastSaves) {
                    serv.broadcast('§7[autosave] Server saved');
                    lastBroadcastTs = now;
                }
            }
            catch (e) {
                serv.warn('Autosave failed: ' + e?.message);
            }
        };
        serv.setInterval(doAutosave, autosaveMs);
    }
    return () => {
        for (const world of Object.values(serv.worlds)) {
            // world.throwOnReadWrite = true
            world.stopSaving();
            // chunks changed since the last interval (a chest edited just before closing) are written too
            void world.saveNow?.().catch(() => { });
        }
    };
};
exports.server = server;
const levelDatWriter = (serv, options) => {
    serv.writeLevelDat = async () => {
        const { worldFolder } = options;
        if (!worldFolder)
            return;
        const getGeneratorName = (world) => {
            const original = serv.worlds[world].generatorName;
            if (original === 'superflat')
                return 'flat';
            if (original === 'noise') {
                const preset = serv.worldSpecs[world]?.preset;
                return (0, presets_1.isNoisePreset)(preset) ? preset : 'default';
            }
            if (original === 'customized')
                return 'customized';
            return original;
        };
        const newLevelDat = {
            RandomSeed: (0, levelDat_1.numberToLongArray)(serv.seed),
            Version: serv.levelData?.Version ?? { Name: options.version },
            generatorName: serv.levelData?.generatorName ?? getGeneratorName('overworld'),
            // WorldGenSettings: {
            //   dimensions: {
            //     'minecraft:overworld': {
            //       generator: { type: getGeneratorName('overworld') }
            //     }
            //   }
            // },
            LevelName: serv.levelData?.LevelName ?? options.levelName, // todo fix typing
            allowCommands: serv.levelData?.allowCommands ?? 1,
            GameType: serv.gameMode ?? options.gameMode ?? 0,
            Difficulty: serv.difficulty ?? options.difficulty ?? 2,
            hardcore: serv.hardcore ?? options.hardcore ?? false,
            SpawnX: serv.spawnPoint?.x ?? serv.levelData?.SpawnX,
            SpawnY: serv.spawnPoint?.y ?? serv.levelData?.SpawnY,
            SpawnZ: serv.spawnPoint?.z ?? serv.levelData?.SpawnZ,
            time: serv.time,
            GameRules: serv.gamerules,
        };
        await (0, levelDat_1.writeLevelDat)(worldFolder + '/level.dat', newLevelDat);
        serv.levelData = {
            ...serv.levelData,
            ...newLevelDat
        };
    };
};
const player = function (player, serv, settings) {
    const registry = (0, prismarine_registry_1.default)(settings.version);
    player.flying = 0;
    player._client.on('abilities', ({ flags }) => {
        // todo check can fly!!
        player.flying = flags & 2;
    });
    player.save = async () => {
        // still joining: it would save an empty inventory over the real one
        if (!player.inventoryLoaded)
            return;
        return await playerDat.save(player, settings.worldFolder || undefined, serv.supportFeature('attributeSnakeCase'), serv.supportFeature('theFlattening'), settings.useInMemoryStorage ?? true);
    };
    player._unloadChunk = (chunkX, chunkZ) => {
        serv._unloadPlayerChunk(chunkX, chunkZ, player);
        if (serv.supportFeature('unloadChunkByEmptyChunk')) {
            player._client.write('map_chunk', {
                x: chunkX,
                z: chunkZ,
                groundUp: true,
                bitMap: 0x0000,
                chunkData: Buffer.alloc(0)
            });
        }
        else if (serv.supportFeature('unloadChunkDirect')) {
            player._client.write('unload_chunk', {
                chunkX,
                chunkZ
            });
        }
    };
    /**
     * Light arrays of the 1.18+ chunk packet in the vanilla byte order (nibbles, low nibble first). prismarine-chunk's dumpLight() writes every
     * section with BitArray.writeBuffer (big-endian longs) while loadParsedLight() on the client reads vanilla bytes, so light reached the client
     * scrambled inside every 16 cells along x (only 1/8 of the cells kept their value). The BitArray's Uint32Array already holds the vanilla layout
     * on little-endian hosts: its bytes are copied as they are (also cheaper than the encoder).
     */
    const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
    const packetLightArrays = (chunk, dumped) => {
        if (!LITTLE_ENDIAN || !chunk.skyLightSections || !chunk.blockLightSections)
            return { skyLight: dumped.skyLight, blockLight: dumped.blockLight };
        const bytes = (sections, mask) => {
            const out = [];
            sections.forEach((section, index) => {
                if (section !== null && mask.get(index))
                    out.push(new Uint8Array(section.data.buffer, section.data.byteOffset, section.data.byteLength).slice());
            });
            return out;
        };
        return { skyLight: bytes(chunk.skyLightSections, chunk.skyLightMask), blockLight: bytes(chunk.blockLightSections, chunk.blockLightMask) };
    };
    player.sendChunk = async (chunkX, chunkZ, column) => {
        await player.behavior('sendChunk', {
            x: chunkX,
            z: chunkZ,
            chunk: column
        }, ({ x, z, chunk } /* : {x, z, chunk: import('prismarine-chunk').PCChunk} */) => {
            serv._finishPlayerChunkLoading(chunkX, chunkZ, player);
            const newLightsFormat = serv.supportFeature('newLightingDataFormat');
            // before 1.14 the light is inside the chunk data (dump()): dumpLight() returns nothing there, and every chunk of a 1.12 / 1.13 world
            // failed to send ("reading 'skyLightMask'") so such worlds never loaded
            const dumpedLights = chunk.dumpLight?.() ?? {};
            const newLightsData = newLightsFormat ? packetLightArrays(chunk, dumpedLights) : undefined;
            const chunkBuffer = chunk.dump();
            const bitMap = chunk.getMask();
            player._client.write('map_chunk', {
                x,
                z,
                groundUp: bitMap !== undefined ? true : undefined,
                //note: it's a flag that tells the client to trust the edges of the chunk, meaning that the client can render the chunk without having to wait for the edges to be sent
                trustEdges: true, // should be false when a chunk section is updated instead of the whole chunk being overwritten, do we ever do that?
                suppressLightUpdates: true, // 1.19.2
                bitMap: bitMap,
                ...serv.supportFeature('blockStateId') && serv.looseProtocolMode ? {
                // groundUp: false,
                // bitMap: undefined // use full mask (e.g. 0xffff is default). workaround for https://github.com/PrismarineJS/prismarine-chunk/issues/205
                } : {},
                biomes: chunk.dumpBiomes(),
                ignoreOldData: true, // should be false when a chunk section is updated instead of the whole chunk being overwritten, do we ever do that?
                heightmaps: {
                    type: 'compound',
                    name: '',
                    value: {
                        MOTION_BLOCKING: { type: 'longArray', value: new Array(serv.supportFeature('dimensionDataIsAvailable') ? 37 : 36).fill([0, 0]) }, // must be
                        WORLD_SURFACE: { type: 'longArray', value: new Array(serv.supportFeature('dimensionDataIsAvailable') ? 37 : 36).fill([0, 0]) },
                    }
                }, // FIXME: fake heightmap
                chunkData: chunkBuffer,
                blockEntities: [],
                // long-array masks (dumpLight): the BitArray objects of the column are not what the client / serializer expect (in-process clients got no light at all)
                skyLightMask: dumpedLights.skyLightMask ?? chunk.skyLightMask,
                emptySkyLightMask: dumpedLights.emptySkyLightMask ?? chunk.emptySkyLightMask,
                blockLightMask: dumpedLights.blockLightMask ?? chunk.blockLightMask,
                emptyBlockLightMask: dumpedLights.emptyBlockLightMask ?? chunk.emptyBlockLightMask,
                ...newLightsData
            });
            if (serv.supportFeature('lightSentSeparately') && !serv.supportFeature('newLightingDataFormat')) {
                player._client.write('update_light', {
                    chunkX: x,
                    chunkZ: z,
                    trustEdges: true, // should be false when a chunk section is updated instead of the whole chunk being overwritten, do we ever do that?
                    skyLightMask: dumpedLights.skyLightMask ?? chunk.skyLightMask,
                    blockLightMask: dumpedLights.blockLightMask ?? chunk.blockLightMask,
                    emptySkyLightMask: dumpedLights.emptySkyLightMask ?? chunk.emptySkyLightMask,
                    emptyBlockLightMask: dumpedLights.emptyBlockLightMask ?? chunk.emptyBlockLightMask,
                    ...newLightsData ? newLightsData : {
                        data: dumpedLights
                    }
                });
            }
            Object.assign(serv.overworld.blockEntityData, column.blockEntities);
            for (const key in column.blockEntities ?? []) {
                const blockEntity = column.blockEntities[key];
                const [x, y, z] = key.split(',').map(a => parseInt(a));
                // data of plugins is not for the client
                if (serv.blockData.has(player.world, { x, y, z }))
                    continue;
                const actionPerBlockName = {
                    mobspawner: 1,
                    control: 2
                };
                const blockName = blockEntity?.id?.value.replace('minecraft:', '').toLowerCase();
                if (blockName) {
                    let action = actionPerBlockName[blockName];
                    if (action === undefined) {
                        if (serv.looseProtocolMode) { // eg mineflayer don't care of action passed here, so lets always send tile entity
                            action = 0;
                        }
                        else {
                            continue;
                        }
                    }
                    player._client.write('tile_entity_data', {
                        location: {
                            x,
                            y,
                            z
                        },
                        action,
                        nbtData: {
                            type: 'compound',
                            name: '',
                            value: blockEntity
                        }
                    });
                }
            }
            return Promise.resolve();
        });
    };
    const CHUNK_PREFETCH = 8;
    player.sendNearbyChunks = (viewDistance, group = false, abortSignal) => {
        player.lastPositionChunkUpdated = player.position;
        const playerChunkX = Math.floor(player.position.x / 16);
        const playerChunkZ = Math.floor(player.position.z / 16);
        Object.keys(player.loadedChunks)
            .map((key) => key.split(',').map(a => parseInt(a)))
            .filter(([x, z]) => Math.abs(x - playerChunkX) > viewDistance || Math.abs(z - playerChunkZ) > viewDistance)
            .forEach(([x, z]) => player._unloadChunk(x, z));
        const todo = (0, utils_1.generateSpiralMatrix)(viewDistance)
            .map(t => ({
            chunkX: playerChunkX + t[0],
            chunkZ: playerChunkZ + t[1]
        }))
            .filter(({ chunkX, chunkZ }) => !player.loadedChunks[`${chunkX},${chunkZ}`]);
        // chunks are sent in spiral order, but generation of the next few is requested ahead of time so a multi-worker generator (staged pipeline) has work for all its workers
        const ahead = new Map();
        const request = (i) => {
            let p = ahead.get(i);
            if (!p && i < todo.length) {
                p = Promise.resolve(player.world.getColumn(todo[i].chunkX, todo[i].chunkZ));
                p.catch(() => { }); // reported when its turn comes
                ahead.set(i, p);
            }
            return p;
        };
        return todo.reduce((acc, { chunkX, chunkZ }, i) => {
            const p = acc
                .then(() => {
                if (abortSignal?.aborted)
                    return;
                serv.abortSignal.throwIfAborted();
                for (let k = 1; k <= CHUNK_PREFETCH; k++)
                    request(i + k);
                const col = request(i);
                ahead.delete(i);
                return col;
            })
                .then((column) => {
                if (!column || abortSignal?.aborted)
                    return;
                return player.sendChunk(chunkX, chunkZ, column);
            });
            return group ? p.then(() => sleep(5)) : p;
        }, Promise.resolve());
    };
    function sleep(ms = 0) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    player.sendMap = () => {
        return player.sendNearbyChunks(settings['view-distance'])
            .catch((err) => setTimeout(() => { throw err; }));
    };
    player.sendRestMap = () => {
        player.sendingChunks = true;
        player.sendingChunksAbortController?.abort();
        player.sendingChunksAbortController = new AbortController();
        player.sendNearbyChunks(Math.min(player.view, settings['max-view-distance'] ?? player.view), true, player.sendingChunksAbortController.signal)
            .then(() => { player.sendingChunks = false; })
            .catch((err) => {
            // the server was closed meanwhile
            if (!serv.abortSignal.aborted)
                setTimeout(() => { throw err; });
        });
    };
    player.sendSpawnPosition = () => {
        player._client.write('spawn_position', {
            location: player.spawnPoint,
            angle: 0,
        });
    };
    player._unloadAllChunks = () => {
        Object.keys(player.loadedChunks)
            .map((key) => key.split(',').map(a => parseInt(a)))
            .forEach(([x, z]) => player._unloadChunk(x, z));
    };
    player.changeWorld = async (world, opt) => {
        if (player.world === world && !opt?.force)
            return Promise.resolve();
        opt = opt || {};
        const from = player.world;
        // the chunks are released in the world they belong to: `player.world` is switched only afterwards
        player._unloadAllChunks();
        player.world = world;
        if (typeof opt.gamemode !== 'undefined') {
            if (opt.gamemode !== player.gameMode)
                player.prevGameMode = player.gameMode;
            player.gameMode = opt.gamemode;
        }
        player._client.write('respawn', serv.supportFeature('spawnRespawnWorldDataField')
            ? { worldState: serv.worldState(world, opt.gamemode || player.gameMode, player.prevGameMode, opt.dimension), copyMetadata: 1 }
            : {
                previousGameMode: player.prevGameMode,
                ...serv.worldClientInfo(world, opt.dimension),
                difficulty: opt.difficulty || serv.difficulty,
                hashedSeed: serv.hashedSeed,
                gamemode: opt.gamemode || player.gameMode,
                levelType: 'default',
                isDebug: false,
                isFlat: false,
                copyMetadata: true
            });
        await player.findSpawnPoint();
        // `player.spawnPoint` is the respawn point in the overworld: another world has its own standable entry point
        player.position = opt.position ?? (world === serv.overworld || !serv.worldEntryPoint ? player.spawnPoint : await serv.worldEntryPoint(world, from, player.position));
        player.sendSpawnPosition();
        player.sendTime();
        player.updateAndSpawn();
        await player.sendMap();
        player.sendSelfPosition(false);
        player.emit('change_world');
        await player.waitPlayerLogin();
        player.sendRestMap();
    };
};
exports.player = player;
exports.usedServerPathsV1 = [
    'region',
    'level.dat',
    'playerdata',
    'Warp files',
    'icon.png'
];
