"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatToNbt = void 0;
const prismarine_nbt_1 = __importDefault(require("prismarine-nbt"));
const toTag = (value) => {
    if (typeof value === 'string')
        return prismarine_nbt_1.default.string(value);
    if (typeof value === 'boolean')
        return prismarine_nbt_1.default.byte(value ? 1 : 0);
    if (typeof value === 'number')
        return Number.isInteger(value) ? prismarine_nbt_1.default.int(value) : prismarine_nbt_1.default.double(value);
    if (Array.isArray(value)) {
        // a list has one type: strings between components become components
        return value.length ? prismarine_nbt_1.default.list(prismarine_nbt_1.default.comp(value.map(item => (0, exports.chatToNbt)(item).value))) : undefined;
    }
    if (value && typeof value === 'object')
        return prismarine_nbt_1.default.comp(tagsOf(value));
    return undefined;
};
const tagsOf = (object) => Object.fromEntries(Object.entries(object)
    .map(([key, value]) => [key, toTag(value)])
    .filter(([, tag]) => tag !== undefined));
/** A text or JSON chat component as the NBT component that packets have since 1.20.3 */
const chatToNbt = (message) => {
    if (Array.isArray(message))
        return (0, exports.chatToNbt)({ text: '', extra: message });
    if (message && typeof message === 'object')
        return prismarine_nbt_1.default.comp(tagsOf(message));
    return prismarine_nbt_1.default.comp({ text: prismarine_nbt_1.default.string(String(message)) });
};
exports.chatToNbt = chatToNbt;
