"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./index");
const vitest_1 = require("vitest");
const spiral_1 = require("./spiral");
(0, vitest_1.test)('spiral', () => {
    (0, vitest_1.expect)((0, spiral_1.generateSpiralMatrix)(1)).toMatchInlineSnapshot(`
    [
      [
        0,
        0,
      ],
      [
        1,
        0,
      ],
      [
        1,
        1,
      ],
      [
        0,
        1,
      ],
      [
        -1,
        1,
      ],
      [
        -1,
        0,
      ],
      [
        -1,
        -1,
      ],
      [
        0,
        -1,
      ],
      [
        1,
        -1,
      ],
    ]
  `);
    (0, vitest_1.expect)((0, spiral_1.generateSpiralMatrix)(2).length).toEqual(25);
});
(0, vitest_1.test)('ViewRect', () => {
    const rect = new index_1.ViewRect(0, 0, 1);
    (0, vitest_1.expect)(rect.contains(0, 0)).toEqual(true);
    (0, vitest_1.expect)(rect.contains(0, 1)).toEqual(true);
    (0, vitest_1.expect)(rect.contains(0, 2)).toEqual(false);
});
