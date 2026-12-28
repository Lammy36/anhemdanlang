"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.craftingRemainder = void 0;
exports.findCraftingResult = findCraftingResult;
const indexes = new WeakMap();
const keyOf = (raw) => {
    if (raw === null || raw === undefined || raw === -1)
        return null;
    if (typeof raw === 'number')
        return `${raw}`;
    if (Array.isArray(raw))
        return raw[0] === null || raw[0] === -1 ? null : raw[1] === undefined || raw[1] === null ? `${raw[0]}` : `${raw[0]}:${raw[1]}`;
    if (raw.id === null || raw.id === -1)
        return null;
    return raw.metadata === undefined || raw.metadata === null ? `${raw.id}` : `${raw.id}:${raw.metadata}`;
};
const resultOf = (raw) => {
    if (!raw)
        return undefined;
    if (typeof raw === 'number')
        return { id: raw, count: 1 };
    if (Array.isArray(raw))
        return { id: raw[0], count: raw[1] ?? 1 };
    return { id: raw.id, count: raw.count ?? 1, metadata: raw.metadata };
};
/** the one material that differs between two variants of a recipe (`[from, to]`), undefined when they differ in more */
const singleDifference = (a, b) => {
    const mapped = new Map();
    for (const [i, from] of a.entries()) {
        const to = b[i];
        if (from === null || to === null) {
            if (from !== to)
                return undefined;
            continue;
        }
        if (mapped.has(from) && mapped.get(from) !== to)
            return undefined;
        mapped.set(from, to);
    }
    const changed = [...mapped].filter(([from, to]) => from !== to);
    return changed.length === 1 ? changed[0] : undefined;
};
function buildIndex(mcData) {
    const recipes = mcData.recipes;
    const index = { size: Object.keys(recipes).length, shaped: new Map(), shapeless: new Map() };
    const add = (map, count, recipe) => { map.has(count) ? map.get(count).push(recipe) : map.set(count, [recipe]); };
    for (const variants of Object.values(recipes)) {
        const bases = [];
        for (const variant of variants) {
            const result = resultOf(variant.result);
            if (!result?.id)
                continue;
            if (variant.inShape) {
                const rows = variant.inShape.map(row => row.map(keyOf));
                const width = Math.max(...rows.map(row => row.length));
                const keys = rows.flatMap(row => Array.from({ length: width }, (_, i) => row[i] ?? null));
                const trimmed = trim(keys, width);
                if (!trimmed)
                    continue;
                const shape = `${trimmed.width}x${trimmed.height}:${result.id}:${result.count}:${result.metadata ?? ''}`;
                let merged = false;
                for (const base of bases) {
                    if (base.shape !== shape)
                        continue;
                    const change = singleDifference(base.keys, trimmed.cells);
                    if (!change)
                        continue;
                    base.keys.forEach((key, i) => { if (key === change[0])
                        base.cells[i].add(change[1]); });
                    merged = true;
                    break;
                }
                if (merged)
                    continue;
                const cells = trimmed.cells.map(key => key === null ? null : new Set([key]));
                bases.push({ shape, keys: trimmed.cells, cells });
                add(index.shaped, cells.filter(Boolean).length, { width: trimmed.width, height: trimmed.height, cells, result });
            }
            else if (variant.ingredients) {
                const keys = variant.ingredients.map(keyOf).filter((key) => key !== null);
                if (keys.length)
                    add(index.shapeless, keys.length, { cells: keys.map(key => new Set([key])), result });
            }
        }
    }
    return index;
}
/** cuts empty rows and columns off a grid, undefined when it is empty */
function trim(grid, width) {
    const height = Math.ceil(grid.length / width);
    let [left, right, top, bottom] = [width, -1, height, -1];
    grid.forEach((cell, i) => {
        if (cell === null)
            return;
        const x = i % width;
        const y = Math.floor(i / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
    });
    if (right < 0)
        return undefined;
    const cells = [];
    for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++)
            cells.push(grid[y * width + x]);
    return { width: right - left + 1, height: bottom - top + 1, cells };
}
const accepts = (cell, item) => cell.has(`${item.type}`) || cell.has(`${item.type}:${item.metadata ?? 0}`);
/** the result of a crafting grid, given row by row */
function findCraftingResult(mcData, slots, gridWidth) {
    if (!mcData.recipes)
        return undefined;
    const grid = trim(slots.map(slot => slot ?? null), gridWidth);
    if (!grid)
        return undefined;
    let index = indexes.get(mcData.recipes);
    // recipes can be added while the server runs
    if (!index || index.size !== Object.keys(mcData.recipes).length)
        indexes.set(mcData.recipes, index = buildIndex(mcData));
    const items = grid.cells.filter((item) => item !== null);
    const { width, height, cells } = grid;
    for (const recipe of index.shaped.get(items.length) ?? []) {
        if (recipe.width !== width || recipe.height !== height)
            continue;
        const fits = (mirrored) => recipe.cells.every((cell, i) => {
            const x = i % width;
            const item = cells[i - x + (mirrored ? width - 1 - x : x)];
            return cell ? item !== null && accepts(cell, item) : item === null;
        });
        if (fits(false) || fits(true))
            return recipe.result;
    }
    for (const recipe of index.shapeless.get(items.length) ?? []) {
        const left = [...recipe.cells];
        const fits = items.every(item => {
            // an exact id:metadata ingredient before one that takes any metadata
            let at = left.findIndex(cell => cell.has(`${item.type}:${item.metadata ?? 0}`));
            if (at === -1)
                at = left.findIndex(cell => accepts(cell, item));
            if (at === -1)
                return false;
            left.splice(at, 1);
            return true;
        });
        if (fits)
            return recipe.result;
    }
    return undefined;
}
/** what stays in the grid when an ingredient is used up */
const REMAINDERS = {
    water_bucket: 'bucket', lava_bucket: 'bucket', milk_bucket: 'bucket', honey_bottle: 'glass_bottle', dragon_breath: 'glass_bottle'
};
const craftingRemainder = (mcData, item) => mcData.itemsByName[REMAINDERS[item.name]]?.id;
exports.craftingRemainder = craftingRemainder;
