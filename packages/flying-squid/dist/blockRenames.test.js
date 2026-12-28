"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const blockRenames_1 = require("./blockRenames");
(0, vitest_1.test)('works', () => {
    (0, vitest_1.expect)((0, blockRenames_1.getRenamedData)('blocks', 'short_grass', '1.20.3', '1.8.8')).toEqual('tallgrass');
    (0, vitest_1.expect)((0, blockRenames_1.getRenamedData)('blocks', ['standing_sign', 'grass'], '1.8.8', '1.16')).toEqual(['oak_sign', 'grass_block']);
    (0, vitest_1.expect)((0, blockRenames_1.getRenamedData)('blocks', ['stone'], '1.8.8', '1.8.8')).toEqual(['stone']);
    (0, vitest_1.expect)((0, blockRenames_1.getRenamedData)('blocks', ['stone'], '1.20.3', '1.20.3')).toEqual(['stone']);
    (0, vitest_1.expect)((0, blockRenames_1.getRenamedData)('blocks', ['stone'], '1.8.8', '1.20.4')).toEqual(['stone']);
    (0, vitest_1.expect)((0, blockRenames_1.getRenamedData)('blocks', ['planks'], '1.8.8', '1.20.4')).toEqual(['oak_planks']);
});
