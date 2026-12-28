"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const minecraft_data_1 = __importDefault(require("minecraft-data"));
const prismarine_block_1 = __importDefault(require("prismarine-block"));
const user_error_1 = __importDefault(require("./user_error"));
const blockArgument_1 = require("./blockArgument");
const VERSION = '1.20.1';
const registry = (0, minecraft_data_1.default)(VERSION);
const Block = prismarine_block_1.default(VERSION);
(0, vitest_1.test)('a bare name gives the default state', () => {
    (0, vitest_1.expect)((0, blockArgument_1.parseBlockArgument)(registry, 'stone').stateId).toBe(registry.blocksByName.stone.defaultState);
    (0, vitest_1.expect)((0, blockArgument_1.parseBlockArgument)(registry, 'minecraft:ladder').stateId).toBe(registry.blocksByName.ladder.defaultState);
    (0, vitest_1.expect)((0, blockArgument_1.parseBlockArgument)(registry, 'ladder[]').stateId).toBe(registry.blocksByName.ladder.defaultState);
});
(0, vitest_1.test)('properties give the same state id as prismarine-block', () => {
    const cases = [
        ['ladder[facing=west]', { facing: 'west', waterlogged: false }],
        ['ladder[facing=east,waterlogged=true]', { facing: 'east', waterlogged: true }],
        ['redstone_wire[power=15,east=side]', { power: 15, east: 'side', north: 'none', south: 'none', west: 'none' }],
        ['oak_log[axis=x]', { axis: 'x' }],
        ['candle[lit=true,candles=3]', { lit: true, candles: 3, waterlogged: false }],
        ['minecraft:furnace[ lit = true , facing = south ]', { lit: true, facing: 'south' }]
    ];
    for (const [arg, props] of cases) {
        const name = arg.replace(/^minecraft:/, '').split('[')[0];
        (0, vitest_1.expect)((0, blockArgument_1.parseBlockArgument)(registry, arg).stateId, arg).toBe(Block.fromProperties(registry.blocksByName[name].id, props, 0).stateId);
    }
});
(0, vitest_1.test)('state ids decode back to their properties', () => {
    const { stateId } = (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing=west]');
    (0, vitest_1.expect)((0, blockArgument_1.blockStateProperties)(registry.blocksByName.ladder, stateId)).toEqual({ facing: 'west', waterlogged: 'false' });
});
(0, vitest_1.test)('wrong blocks, properties and values are user errors naming what is allowed', () => {
    (0, vitest_1.expect)(() => (0, blockArgument_1.parseBlockArgument)(registry, 'not_a_block')).toThrow(user_error_1.default);
    (0, vitest_1.expect)(() => (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[color=red]')).toThrow(/has no property "color" \(it has facing, waterlogged\)/);
    (0, vitest_1.expect)(() => (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing=up]')).toThrow(/allowed: north, south, west, east/);
    (0, vitest_1.expect)(() => (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing]')).toThrow(user_error_1.default);
    (0, vitest_1.expect)(() => (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing=west,facing=east]')).toThrow(/twice/);
    (0, vitest_1.expect)(() => (0, blockArgument_1.parseBlockArgument)(registry, 'stone[axis=x]')).toThrow(/stone has no property "axis"$/);
});
(0, vitest_1.test)('blockMatchesArgument compares the block and only the written properties', () => {
    const westLadder = (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing=west]').stateId;
    (0, vitest_1.expect)((0, blockArgument_1.blockMatchesArgument)(registry, (0, blockArgument_1.parseBlockArgument)(registry, 'ladder'), westLadder)).toBe(true);
    (0, vitest_1.expect)((0, blockArgument_1.blockMatchesArgument)(registry, (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing=west]'), westLadder)).toBe(true);
    (0, vitest_1.expect)((0, blockArgument_1.blockMatchesArgument)(registry, (0, blockArgument_1.parseBlockArgument)(registry, 'ladder[facing=east]'), westLadder)).toBe(false);
    (0, vitest_1.expect)((0, blockArgument_1.blockMatchesArgument)(registry, (0, blockArgument_1.parseBlockArgument)(registry, 'stone'), westLadder)).toBe(false);
});
(0, vitest_1.test)('completion walks name -> [ -> property= -> value , or ]', () => {
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'lad')).toContain('ladder');
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'ladder')).toContain('ladder[');
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'stone')).not.toContain('stone[');
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'ladder[')).toEqual(['ladder[facing=', 'ladder[waterlogged=']);
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'ladder[facing=')).toEqual([
        'ladder[facing=north,', 'ladder[facing=north]',
        'ladder[facing=south,', 'ladder[facing=south]',
        'ladder[facing=west,', 'ladder[facing=west]',
        'ladder[facing=east,', 'ladder[facing=east]'
    ]);
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'ladder[facing=west,')).toEqual(['ladder[facing=west,waterlogged=']);
    (0, vitest_1.expect)((0, blockArgument_1.completeBlockArgument)(registry, 'ladder[facing=west,waterlogged=')).toEqual(['ladder[facing=west,waterlogged=true]', 'ladder[facing=west,waterlogged=false]']);
});
