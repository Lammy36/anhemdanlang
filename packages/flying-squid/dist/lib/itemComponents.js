"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fromPieces = void 0;
exports.sameComponents = sameComponents;
exports.setItemDamage = setItemDamage;
exports.toPieces = toPieces;
exports.getItemData = getItemData;
exports.setItemData = setItemData;
exports.saveComponents = saveComponents;
exports.loadComponents = loadComponents;
function sameComponents(a, b) {
    return JSON.stringify([a.components, a.removedComponents]) === JSON.stringify([b.components, b.removedComponents]);
}
/** sets a component without touching copies of the item (they share the list) */
function setComponent(item, type, data) {
    item.components = [...item.components.filter(c => c.type !== type), { type, data }];
    item.componentMap = new Map(item.components.map(c => [c.type, c]));
}
/** Used up durability. Since 1.20.5 it is the `damage` component, which prismarine-item reads but does not write. */
function setItemDamage(item, used) {
    if (item.componentMap)
        setComponent(item, 'damage', used);
    else
        item.durabilityUsed = used;
}
/**
 * JSON as a list of strings for NBT, where one string ends at 64 KB. Half of a letter outside of the basic plane cannot be written, they are escaped.
 */
function toPieces(value) {
    const json = (JSON.stringify(value) ?? 'null').replace(/[\ud800-\udfff]/g, half => `\\u${half.charCodeAt(0).toString(16)}`);
    return json.match(/[^]{1,16000}/g);
}
const fromPieces = (pieces) => JSON.parse(pieces.join(''));
exports.fromPieces = fromPieces;
/** custom data of an item as NBT, by name: a component since 1.20.5, a tag before */
const customData = (item) => (item.components ? item.components.find(c => c.type === 'custom_data')?.data : item.nbt)?.value ?? {};
/** What a plugin has put into an item under this name. */
function getItemData(item, name) {
    const pieces = item && customData(item)[name]?.value?.value;
    return Array.isArray(pieces) ? (0, exports.fromPieces)(pieces) : undefined;
}
/** Puts anything JSON can hold into an item, `undefined` takes it out. It stays with the item everywhere, and only items with the same data go on one stack. */
function setItemData(item, name, data) {
    const { [name]: _, ...others } = customData(item);
    const all = Object.entries(others);
    if (data !== undefined)
        all.push([name, { type: 'list', value: { type: 'string', value: toPieces(data) } }]);
    // always in the same order: this is how stacks are compared
    const value = Object.fromEntries(all.sort(([a], [b]) => a < b ? -1 : 1));
    if (!item.components)
        item.nbt = all.length ? { type: 'compound', name: '', value } : null;
    else if (all.length)
        setComponent(item, 'custom_data', { type: 'compound', value });
    else {
        item.components = item.components.filter(c => c.type !== 'custom_data');
        item.componentMap = new Map(item.components.map(c => [c.type, c]));
    }
}
// Components in the standard on-disk format. custom_data is itself NBT.
function saveComponents(item, out) {
    const value = {};
    for (const { type, data } of item.components ?? []) {
        if (type === 'custom_data')
            value['minecraft:custom_data'] = data;
        if (type === 'damage' && data)
            value['minecraft:damage'] = { type: 'int', value: data };
    }
    if (Object.keys(value).length)
        out.components = { type: 'compound', value };
}
function loadComponents(item, raw) {
    const saved = raw.components?.value;
    if (!saved || !item.components)
        return item;
    if (saved['minecraft:custom_data'])
        setComponent(item, 'custom_data', saved['minecraft:custom_data']);
    if (saved['minecraft:damage']?.value)
        setComponent(item, 'damage', saved['minecraft:damage'].value);
    return item;
}
