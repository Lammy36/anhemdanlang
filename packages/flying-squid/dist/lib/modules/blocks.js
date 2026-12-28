"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = exports.player = void 0;
const user_error_1 = __importDefault(require("../user_error"));
const blockArgument_1 = require("../blockArgument");
const commandArgs_1 = require("../commandArgs");
const vec3_1 = require("vec3");
const player = function (player, serv) {
    player.changeBlock = async (position, stateId, blockData, notify = true, cause = { player }) => {
        if (serv.blacklistedBlocks && serv.blacklistedBlocks.has(serv.mcData.blocks[stateId]?.name)) {
            return;
        }
        if (serv.isBlockAllowed && !serv.isBlockAllowed(position, stateId, { player, type: 'updateWorld' })) {
            return;
        }
        if (!player.debugDigChunkUpdate) {
            serv.getNearby({
                world: player.world,
                position
            })
                .forEach(p => p.sendBlock(position, stateId /* , blockData */)); // todo
        }
        await serv.writeBlock(player.world, position, stateId, cause);
        if (blockData) {
            await player.world.setBlockData(position, blockData);
        }
        if (notify) {
            if (stateId === 0)
                serv.notifyNeighborsOfStateChange(player.world, position, serv.tickCount, serv.tickCount, true);
            else
                serv.updateBlock(player.world, position, serv.tickCount, serv.tickCount, true);
        }
        if (player.debugDigChunkUpdate) {
            // Resend current player chunk to update client with latest block changes
            const playerChunkX = Math.floor(player.position.x / 16);
            const playerChunkZ = Math.floor(player.position.z / 16);
            player.world.getColumn(playerChunkX, playerChunkZ).then((column) => {
                player.sendChunk(playerChunkX, playerChunkZ, column);
            }).catch(err => {
                console.warn('Failed to resend chunk for debug:', err);
            });
        }
    };
    player.sendBlock = (position, blockStateId) => // Call from player.setBlock unless you want "local" fake blocks
     player.behavior('sendBlock', {
        position
    }, ({ position }) => {
        player._client.write('block_change', {
            location: position,
            type: blockStateId
        });
    });
    player.setBlock = (position, stateId, cause = { player }) => serv.setBlock(player.world, position, stateId, cause);
    player.sendBlockAction = async (position, actionId, actionParam, blockType) => {
        if (!blockType) {
            const location = new vec3_1.Vec3(position.x, position.y, position.z);
            blockType = await player.world.getBlockType(location);
        }
        player.behavior('sendBlockAction', {
            position,
            blockType,
            actionId,
            actionParam
        }, ({ position, blockType, actionId, actionParam }) => {
            player._client.write('block_action', {
                location: position,
                byte1: actionId,
                byte2: actionParam,
                blockId: blockType
            });
        });
    };
    player.setBlockAction = (position, actionId, actionParam) => serv.setBlockAction(player.world, position, actionId, actionParam);
};
exports.player = player;
const server = function (serv, { version }) {
    const mcData = require('prismarine-registry')(version);
    const blocks = mcData.blocks;
    const postFlatenning = serv.supportFeature('theFlattening');
    /** world and origin for relative (~) coordinates: the player's, or the overworld at 0 128 0 from the console */
    const commandWorld = (ctx) => ({
        world: ctx.player ? ctx.player.world : serv.overworld,
        origin: ctx.player ? ctx.player.position : new vec3_1.Vec3(0, 128, 0)
    });
    const parsePosition = (args, origin) => {
        const axes = ['x', 'y', 'z'];
        const coords = args.map((value, i) => serv.posFromString(value, origin[axes[i]]));
        if (coords.some(c => !Number.isFinite(c)))
            throw new user_error_1.default(`Invalid position "${args.join(' ')}"`);
        return new vec3_1.Vec3(coords[0], coords[1], coords[2]).floored();
    };
    /** block argument -> state id; pre-flattening versions take a numeric data value after the block */
    const parseBlock = (arg, data) => {
        if (postFlatenning)
            return (0, blockArgument_1.parseBlockArgument)(mcData, arg);
        const parsed = (0, blockArgument_1.parseBlockArgument)(mcData, arg.replace(/\[.*$/, ''));
        const meta = data && /^\d+$/.test(data) ? +data : 0;
        return { ...parsed, stateId: parsed.block.id << 4 | meta };
    };
    const placeBlock = async (world, position, stateId, mode) => {
        const old = await world.getBlockStateId(position);
        if (mode === 'keep' && old !== 0)
            return false;
        if (old === stateId)
            return false;
        if (mode === 'destroy' && old !== 0) {
            const oldBlock = postFlatenning ? mcData.blocksArray.find(b => old >= b.minStateId && old <= b.maxStateId) : blocks[old >> 4];
            if (oldBlock)
                serv.dropItem?.(world, position.offset(0.5, 0.5, 0.5), oldBlock.name);
        }
        await serv.setBlock(world, position, stateId);
        return true;
    };
    serv.commands.add({
        base: 'setblock',
        info: 'set a block at a position',
        usage: postFlatenning
            ? '/setblock <x> <y> <z> <block>[property=value,...] [replace|keep|destroy]'
            : '/setblock <x> <y> <z> <block> [data] [replace|keep|destroy]',
        op: true,
        tab: postFlatenning
            ? ['blockX', 'blockY', 'blockZ', 'block', 'setblockMode']
            : ['blockX', 'blockY', 'blockZ', 'block', 'number', 'setblockMode'],
        parse(str) {
            const args = (0, commandArgs_1.splitCommandArgs)(str);
            if (args.length < 4)
                return false;
            return args;
        },
        async action(args, ctx) {
            const { world, origin } = commandWorld(ctx);
            const position = parsePosition(args.slice(0, 3), origin);
            const rest = args.slice(4);
            const data = !postFlatenning && rest[0] && /^\d+$/.test(rest[0]) ? rest.shift() : undefined;
            const mode = rest[0] ?? 'replace';
            if (!['replace', 'keep', 'destroy'].includes(mode))
                throw new user_error_1.default(`Unknown mode "${mode}" (replace, keep, destroy)`);
            const { stateId } = parseBlock(args[3], data);
            const changed = await placeBlock(world, position, stateId, mode);
            return changed ? `Changed the block at ${position.x}, ${position.y}, ${position.z}` : 'Could not set the block';
        }
    });
    serv.commands.add({
        base: 'setblockaction',
        info: 'set a block action',
        usage: '/setblockaction <x> <y> <z> <actionId> <actionParam>',
        op: true,
        tab: ['blockX', 'blockY', 'blockZ', 'number', 'number'],
        parse(str) {
            const results = str.match(/^(-?[0-9]+) (-?[0-9]+) (-?[0-9]+) (-?[0-9]+) (-?[0-9]+)?/);
            if (!results)
                return false;
            return results;
        },
        action(params, ctx) {
            if (ctx.player)
                ctx.player.setBlockAction(new vec3_1.Vec3(+params[1], +params[2], +params[3]).floored(), +params[4], Number(params[5]));
            else
                serv.setBlockAction(serv.overworld, new vec3_1.Vec3(+params[1], +params[2], +params[3]).floored(), +params[4], Number(params[5]));
        }
    });
    const FILL_LIMIT = 32768;
    serv.commands.add({
        base: 'fill',
        op: true,
        info: 'Fills a region with a specific block',
        usage: '/fill <x1> <y1> <z1> <x2> <y2> <z2> <block>[property=value,...] [replace [<filter>]|keep|hollow|outline|destroy]',
        tab: ['blockX', 'blockY', 'blockZ', 'blockX', 'blockY', 'blockZ', 'block', 'fillMode', 'fillFilter'],
        parse(str) {
            const args = (0, commandArgs_1.splitCommandArgs)(str);
            if (args.length < 7)
                return false;
            return args;
        },
        async action(args, ctx) {
            const { world, origin } = commandWorld(ctx);
            const from = parsePosition(args.slice(0, 3), origin);
            const to = parsePosition(args.slice(3, 6), origin);
            const { stateId } = parseBlock(args[6]);
            const mode = args[7] ?? 'replace';
            if (!['replace', 'keep', 'hollow', 'outline', 'destroy'].includes(mode))
                throw new user_error_1.default(`Unknown mode "${mode}" (replace, keep, hollow, outline, destroy)`);
            const filter = mode === 'replace' && args[8] ? parseBlock(args[8]) : undefined;
            const min = new vec3_1.Vec3(Math.min(from.x, to.x), Math.min(from.y, to.y), Math.min(from.z, to.z));
            const max = new vec3_1.Vec3(Math.max(from.x, to.x), Math.max(from.y, to.y), Math.max(from.z, to.z));
            const volume = (max.x - min.x + 1) * (max.y - min.y + 1) * (max.z - min.z + 1);
            if (volume > FILL_LIMIT)
                throw new user_error_1.default(`Too many blocks in the specified area (maximum ${FILL_LIMIT}, specified ${volume})`);
            let changes = 0;
            for (let x = min.x; x <= max.x; x++) {
                for (let y = min.y; y <= max.y; y++) {
                    for (let z = min.z; z <= max.z; z++) {
                        const position = new vec3_1.Vec3(x, y, z);
                        const edge = x === min.x || x === max.x || y === min.y || y === max.y || z === min.z || z === max.z;
                        let target = stateId;
                        if (!edge && mode === 'hollow')
                            target = 0;
                        if (!edge && mode === 'outline')
                            continue;
                        if (filter && !(0, blockArgument_1.blockMatchesArgument)(mcData, filter, await world.getBlockStateId(position)))
                            continue;
                        if (await placeBlock(world, position, target, mode === 'keep' ? 'keep' : mode === 'destroy' ? 'destroy' : 'replace'))
                            changes++;
                    }
                }
            }
            return changes ? `Successfully filled ${changes} block(s)` : 'No blocks were filled';
        }
    });
    // serv.commands.add({
    //   base: 'clone',
    //   info: 'Fills a region with a specific block',
    //   usage: '/clone <from> <to> <block>', // todo impl destroy|hollow|keep|outline|replace filter
    //   parse(string, ctx) {
    //       return string.split(' ')
    //   },
    //   action([sX, sY, sZ, tX, tY, tZ, blockArg], ctx) {
    //      const block = [] // todo resolve block
    //   },
    // })
    serv.commands.add({
        base: 'testforblock',
        info: 'test whether a block (and the properties given) is at a position',
        op: true,
        usage: '/testforblock <x> <y> <z> <block>[property=value,...]',
        tab: ['blockX', 'blockY', 'blockZ', 'block'],
        parse(str) {
            const args = (0, commandArgs_1.splitCommandArgs)(str);
            if (args.length < 4)
                return false;
            return args;
        },
        async action(args, ctx) {
            const { world, origin } = commandWorld(ctx);
            const position = parsePosition(args.slice(0, 3), origin);
            const expected = parseBlock(args[3]);
            const actual = await world.getBlockStateId(position);
            if (postFlatenning ? (0, blockArgument_1.blockMatchesArgument)(mcData, expected, actual) : actual >> 4 === expected.block.id)
                return 'Successfully found the block';
            throw new user_error_1.default(`The block at ${position.x}, ${position.y}, ${position.z} is not ${args[3]}`);
        }
    });
};
exports.server = server;
