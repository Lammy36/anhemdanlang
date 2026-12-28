"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hotbarFirst = void 0;
exports.sameItem = sameItem;
exports.withCount = withCount;
exports.insertItem = insertItem;
exports.roomFor = roomFor;
exports.updateCraftingResult = updateCraftingResult;
exports.returnItems = returnItems;
exports.clickWindow = clickWindow;
const craftingRecipes_1 = require("./craftingRecipes");
const itemComponents_1 = require("./itemComponents");
const drags = new WeakMap();
const emptyNbt = (nbt) => !nbt || !Object.keys(nbt.value ?? {}).length;
/** the two items can share a stack */
function sameItem(a, b) {
    return a.type === b.type && (a.metadata ?? 0) === (b.metadata ?? 0) &&
        ((emptyNbt(a.nbt) && emptyNbt(b.nbt)) || JSON.stringify(a.nbt) === JSON.stringify(b.nbt)) && (0, itemComponents_1.sameComponents)(a, b);
}
/** a copy with another count, null when nothing is left */
function withCount(item, count) {
    if (count <= 0)
        return null;
    const ItemClass = item.constructor;
    const copy = Object.assign(Object.create(ItemClass.prototype), item);
    copy.count = count;
    return copy;
}
const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
const ARMOR_SLOTS = { 5: /_helmet$|_skull$|_head$|^skull$|^carved_pumpkin$/, 6: /_chestplate$|^elytra$/, 7: /_leggings$/, 8: /_boots$/ };
/** items added with `registerContent` can name their slot: `equipSlot: 6` is worn on the chest */
const wornIn = ({ registry }, slot, item) => ARMOR_SLOTS[slot].test(item.name) || registry.itemsByName[item.name]?.equipSlot === slot;
const canPlace = (ctx, slot, item) => {
    const { window, rules, isPlayerInventory } = ctx;
    if (slot === 0 && rules.crafting)
        return false;
    if (isPlayerInventory && ARMOR_SLOTS[slot])
        return wornIn(ctx, slot, item);
    return slot >= window.inventoryStart || rules.canPlace?.(slot, item) !== false;
};
const maxStack = (ctx, slot, item) => ctx.isPlayerInventory && ARMOR_SLOTS[slot] ? 1 : item.stackSize;
const slotOf = (window, slot) => window.slots[slot] ?? null;
const setSlot = (window, slot, item) => window.updateSlot(slot, item);
const setCursor = (window, item) => { window.selectedItem = item; };
const cursorOf = (window) => window.selectedItem ?? null;
/** Puts an item into the slots, on top of the same items first, then into empty slots. Returns what did not fit. */
function insertItem(window, item, slots, ctx) {
    let left = item.count;
    for (const merge of [true, false]) {
        for (const slot of slots) {
            if (left <= 0)
                return null;
            const current = slotOf(window, slot);
            if (merge ? !current || !sameItem(current, item) : current)
                continue;
            if (ctx && !canPlace(ctx, slot, item))
                continue;
            const amount = Math.min(left, (ctx ? maxStack(ctx, slot, item) : item.stackSize) - (current?.count ?? 0));
            if (amount <= 0)
                continue;
            setSlot(window, slot, withCount(item, (current?.count ?? 0) + amount));
            left -= amount;
        }
    }
    return withCount(item, left);
}
/** how many of the item fit into the slots */
function roomFor(window, item, slots) {
    return slots.reduce((room, slot) => {
        const current = slotOf(window, slot);
        return room + (!current ? item.stackSize : sameItem(current, item) ? Math.max(0, item.stackSize - current.count) : 0);
    }, 0);
}
const hotbarFirst = (window) => [...range(window.inventoryEnd - 9, window.inventoryEnd), ...range(window.inventoryStart, window.inventoryEnd - 9)];
exports.hotbarFirst = hotbarFirst;
const gridSlots = ({ start, width }) => range(start, start + width * width);
function updateCraftingResult({ window, rules, registry, Item }) {
    if (!rules.crafting)
        return;
    const found = (0, craftingRecipes_1.findCraftingResult)(registry, gridSlots(rules.crafting).map(slot => slotOf(window, slot)), rules.crafting.width);
    const current = slotOf(window, 0);
    if (!found) {
        if (current)
            setSlot(window, 0, null);
        return;
    }
    const result = new Item(found.id, found.count, found.metadata);
    if (!current || current.count !== result.count || !sameItem(current, result))
        setSlot(window, 0, result);
}
/** uses up one of every ingredient */
function consumeIngredients(ctx) {
    const { window, rules, registry, Item } = ctx;
    for (const slot of gridSlots(rules.crafting)) {
        const item = slotOf(window, slot);
        if (!item)
            continue;
        const remainderId = (0, craftingRecipes_1.craftingRemainder)(registry, item);
        const rest = rules.crafting.refill?.(withCount(item, 1)) ? item : withCount(item, item.count - 1);
        if (remainderId === undefined) {
            if (rest !== item)
                setSlot(window, slot, rest);
            continue;
        }
        const remainder = new Item(remainderId, 1);
        setSlot(window, slot, rest ?? remainder);
        if (rest)
            giveOrDrop(ctx, remainder);
    }
}
function giveOrDrop(ctx, item) {
    const left = insertItem(ctx.window, item, (0, exports.hotbarFirst)(ctx.window));
    if (left)
        ctx.drop(left);
}
/** the items of the crafting grid and the cursor go back to the player: the window closes */
function returnItems(ctx) {
    const { window, rules } = ctx;
    drags.delete(window);
    const cursor = cursorOf(window);
    if (cursor) {
        setCursor(window, null);
        giveOrDrop(ctx, cursor);
    }
    if (!rules.crafting)
        return;
    for (const slot of gridSlots(rules.crafting)) {
        const item = slotOf(window, slot);
        if (!item)
            continue;
        setSlot(window, slot, null);
        giveOrDrop(ctx, item);
    }
    updateCraftingResult(ctx);
}
function takeCrafted(ctx, accept) {
    updateCraftingResult(ctx);
    const result = slotOf(ctx.window, 0);
    if (!result || !accept(result))
        return false;
    consumeIngredients(ctx);
    updateCraftingResult(ctx);
    return true;
}
function normalClick(ctx, slot, right) {
    const { window } = ctx;
    const cursor = cursorOf(window);
    if (ctx.rules.crafting && slot === 0) {
        takeCrafted(ctx, result => {
            if (cursor && (!sameItem(cursor, result) || cursor.count + result.count > cursor.stackSize))
                return false;
            setCursor(window, withCount(result, (cursor?.count ?? 0) + result.count));
            return true;
        });
        return;
    }
    const item = slotOf(window, slot);
    if (!cursor) {
        if (!item)
            return;
        const taken = right ? Math.ceil(item.count / 2) : item.count;
        setCursor(window, withCount(item, taken));
        setSlot(window, slot, withCount(item, item.count - taken));
        return;
    }
    const placeable = canPlace(ctx, slot, cursor);
    const max = maxStack(ctx, slot, cursor);
    if (!item || (placeable && sameItem(item, cursor))) {
        if (!placeable)
            return;
        const amount = Math.min(right ? 1 : cursor.count, max - (item?.count ?? 0));
        if (amount <= 0)
            return;
        setSlot(window, slot, withCount(cursor, (item?.count ?? 0) + amount));
        setCursor(window, withCount(cursor, cursor.count - amount));
    }
    else if (sameItem(item, cursor)) {
        // a slot that only gives (furnace result): it goes on top of the held stack
        if (cursor.count + item.count > cursor.stackSize)
            return;
        setSlot(window, slot, null);
        setCursor(window, withCount(cursor, cursor.count + item.count));
    }
    else if (placeable && cursor.count <= max) {
        setSlot(window, slot, cursor);
        setCursor(window, item);
    }
}
function shiftClick(ctx, slot) {
    const { window, rules, isPlayerInventory } = ctx;
    const { inventoryStart, inventoryEnd } = window;
    const main = range(inventoryStart, inventoryEnd - 9);
    const hotbar = range(inventoryEnd - 9, inventoryEnd);
    const all = [...main, ...hotbar];
    if (rules.crafting && slot === 0) {
        updateCraftingResult(ctx);
        const first = slotOf(window, 0);
        // until the ingredients or the room run out, or the grid makes something else
        const most = first && rules.crafting.refill ? Math.max(1, Math.floor(first.stackSize / first.count)) : 1000;
        for (let i = 0; first && i < most; i++) {
            const made = takeCrafted(ctx, result => {
                if (!sameItem(result, first) || roomFor(window, result, all) < result.count)
                    return false;
                insertItem(window, result, [...all].reverse());
                return true;
            });
            if (!made)
                break;
        }
        return;
    }
    const item = slotOf(window, slot);
    if (!item)
        return;
    let targets;
    if (slot < inventoryStart || (isPlayerInventory && slot === 45)) {
        targets = isPlayerInventory || rules.crafting ? all : [...all].reverse();
    }
    else if (isPlayerInventory) {
        const armor = Object.keys(ARMOR_SLOTS).map(Number).filter(s => wornIn(ctx, s, item) && !slotOf(window, s));
        targets = armor.length ? armor : slot < inventoryEnd - 9 ? hotbar : main;
    }
    else {
        targets = rules.quickMoveTo?.(item) ?? (rules.crafting ? gridSlots(rules.crafting) : range(0, inventoryStart));
        const fits = targets.some(s => {
            const current = slotOf(window, s);
            return canPlace(ctx, s, item) && (!current || (sameItem(current, item) && current.count < item.stackSize));
        });
        if (!fits)
            targets = rules.quickMoveTo || rules.crafting ? (slot < inventoryEnd - 9 ? hotbar : main) : [];
    }
    const left = insertItem(window, item, targets, ctx);
    if ((left?.count ?? 0) !== item.count)
        setSlot(window, slot, left);
}
function numberKey(ctx, slot, key) {
    const { window, isPlayerInventory } = ctx;
    const target = key === 40 ? (isPlayerInventory ? 45 : -1) : window.inventoryEnd - 9 + key;
    if (target < 0 || target === slot || (key > 8 && key !== 40))
        return;
    const other = slotOf(window, target);
    if (ctx.rules.crafting && slot === 0) {
        if (!other)
            takeCrafted(ctx, result => { setSlot(window, target, result); return true; });
        return;
    }
    const item = slotOf(window, slot);
    if (!item && !other)
        return;
    if (other && (!canPlace(ctx, slot, other) || other.count > maxStack(ctx, slot, other)))
        return;
    setSlot(window, slot, other);
    setSlot(window, target, item);
}
function dropFromSlot(ctx, slot, all) {
    const { window } = ctx;
    if (cursorOf(window))
        return;
    if (ctx.rules.crafting && slot === 0) {
        takeCrafted(ctx, result => { ctx.drop(result); return true; });
        return;
    }
    const item = slotOf(window, slot);
    if (!item)
        return;
    const count = all ? item.count : 1;
    setSlot(window, slot, withCount(item, item.count - count));
    ctx.drop(withCount(item, count));
}
/** the held stack is spread over the slots the mouse went over */
function dragClick(ctx, slot, mouseButton) {
    const { window } = ctx;
    const button = mouseButton >> 2; // 0 left (even parts), 1 right (one each), 2 middle (full stacks, creative)
    const phase = mouseButton & 3;
    if (phase === 0) {
        drags.set(window, { button, slots: new Set() });
        return;
    }
    const drag = drags.get(window);
    if (!drag || drag.button !== button)
        return;
    if (phase === 1) {
        drag.slots.add(slot);
        return;
    }
    drags.delete(window);
    const cursor = cursorOf(window);
    if (!cursor || (button === 2 && !ctx.creative))
        return;
    if (drag.slots.size === 1 && button !== 2) {
        normalClick(ctx, [...drag.slots][0], button === 1);
        return;
    }
    const slots = [...drag.slots].filter(s => {
        const item = slotOf(window, s);
        return isSlot(ctx, s) && canPlace(ctx, s, cursor) && (!item || sameItem(item, cursor));
    }).slice(0, button === 2 ? undefined : cursor.count);
    if (!slots.length)
        return;
    const each = button === 0 ? Math.floor(cursor.count / slots.length) : button === 1 ? 1 : cursor.stackSize;
    let left = cursor.count;
    for (const s of slots) {
        const count = slotOf(window, s)?.count ?? 0;
        const amount = Math.min(each, maxStack(ctx, s, cursor) - count);
        if (amount <= 0)
            continue;
        setSlot(window, s, withCount(cursor, count + amount));
        if (button !== 2)
            left -= amount;
    }
    setCursor(window, withCount(cursor, left));
}
/** gathers the same items of the whole window into the held stack */
function doubleClick(ctx) {
    const { window } = ctx;
    const cursor = cursorOf(window);
    if (!cursor)
        return;
    let { count } = cursor;
    for (const fullStacks of [false, true]) {
        for (let slot = ctx.rules.crafting ? 1 : 0; slot < window.slots.length && count < cursor.stackSize; slot++) {
            const item = slotOf(window, slot);
            if (!item || !sameItem(item, cursor) || (item.count >= item.stackSize) !== fullStacks)
                continue;
            const amount = Math.min(item.count, cursor.stackSize - count);
            setSlot(window, slot, withCount(item, item.count - amount));
            count += amount;
        }
    }
    setCursor(window, withCount(cursor, count));
}
const isSlot = ({ window }, slot) => Number.isInteger(slot) && slot >= 0 && slot < window.slots.length;
function clickWindow(ctx, { slot, mouseButton, mode }) {
    const { window } = ctx;
    if (mode === 5) {
        if ((mouseButton & 3) === 1 && !isSlot(ctx, slot))
            return;
        dragClick(ctx, slot, mouseButton);
    }
    else {
        drags.delete(window);
        if (slot === -999) {
            const cursor = cursorOf(window);
            if (mode !== 0 || !cursor)
                return;
            const count = mouseButton === 0 ? cursor.count : 1;
            setCursor(window, withCount(cursor, cursor.count - count));
            ctx.drop(withCount(cursor, count));
            return;
        }
        if (!isSlot(ctx, slot))
            return;
        if (mode === 0 && mouseButton <= 1)
            normalClick(ctx, slot, mouseButton === 1);
        else if (mode === 1)
            shiftClick(ctx, slot);
        else if (mode === 2)
            numberKey(ctx, slot, mouseButton);
        else if (mode === 3) {
            const item = slotOf(window, slot);
            if (ctx.creative && item && !cursorOf(window))
                setCursor(window, withCount(item, item.stackSize));
        }
        else if (mode === 4)
            dropFromSlot(ctx, slot, mouseButton === 1);
        else if (mode === 6) {
            // clicking the crafting result quickly crafts again, it does not gather
            if (ctx.rules.crafting && slot === 0)
                normalClick(ctx, slot, false);
            else
                doubleClick(ctx);
        }
    }
    updateCraftingResult(ctx);
}
