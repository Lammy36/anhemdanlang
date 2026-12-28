"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = exports.entity = void 0;
const change_case_1 = require("change-case");
const user_error_1 = __importDefault(require("../user_error"));
const utils_1 = require("../utils");
const isPlayer = (entity) => entity.type === 'player';
const entity = function (entity, serv) {
    entity.effects = {};
    // 1.21.4 effect registry ids are zero-based (0..38).
    for (let i = 0; i <= 40; i++) {
        entity.effects[i] = null;
    }
    entity.sendEffect = (effectId, { amplifier = 0, duration = 30 * 20, particles = true, whitelist, blacklist = [] } = {}) => {
        if (!whitelist)
            whitelist = serv.getNearby(entity);
        if (entity.type === 'player' && effectId === 0)
            entity.sendAbilities();
        const sendTo = whitelist.filter(p => blacklist.indexOf(p) === -1);
        const data = {
            entityId: entity.id,
            effectId,
            amplifier,
            duration,
            flags: particles ? 0x06 : 0x04
        };
        serv._writeArray('entity_effect', data, sendTo.filter(isPlayer));
    };
    entity.sendRemoveEffect = (effectId, { whitelist, blacklist = [] } = {}) => {
        if (!whitelist)
            whitelist = serv.getNearby(entity);
        const sendTo = whitelist.filter(p => blacklist.indexOf(p) === -1);
        serv._writeArray('remove_entity_effect', {
            entityId: entity.id,
            effectId
        }, sendTo.filter(isPlayer));
    };
    entity.addEffect = (effectId, opt = {}) => {
        const amp = typeof opt.amplifier === 'undefined' ? 0 : opt.amplifier;
        if (!entity.effects[effectId] || opt.override || amp < entity.effects[effectId].amplifier) {
            const previousEffect = entity.effects[effectId];
            if (previousEffect?.timeout)
                clearTimeout(previousEffect.timeout);
            const duration = opt.duration || 30 * 20;
            entity.effects[effectId] = {
                amplifier: opt.amplifier || 0,
                duration,
                particles: opt.particles || true,
                endTick: duration === -1 ? Infinity : serv.tickCount + duration
            };
            if (isPlayer(entity)) {
                entity.sendEffect(effectId, { ...opt, whitelist: [entity] });
            }
            return true;
        }
        else
            return false;
    };
    entity.removeEffect = (effectId, opt) => {
        const effect = entity.effects[effectId];
        if (!effect)
            return;
        entity.effects[effectId] = null;
        entity.sendRemoveEffect(effectId, { ...opt, whitelist: [entity] });
    };
};
exports.entity = entity;
const server = function (serv, options) {
    serv.on('tick', () => {
        for (const entity of Object.values(serv.entities)) {
            if (!entity.effects)
                continue;
            for (const id of Object.keys(entity.effects)) {
                const effect = entity.effects[id];
                if (effect && effect.endTick !== undefined && serv.tickCount >= effect.endTick)
                    entity.removeEffect(Number(id), {});
            }
        }
    });
    serv.commands.add({
        base: 'effect',
        info: 'Give or clear player effects',
        usage: '/effect give <player> <effect> [seconds] [amplifier] [hideParticles] | /effect clear [player]',
        tab: ['player', 'effect', 'number', 'number', 'boolean'],
        op: true,
        onlyPlayer: true,
        parse(str) {
            const tokens = String(str ?? '').trim().split(/\s+/).filter(Boolean);
            if (!tokens.length) return false;
            if (tokens[0] === 'clear') {
                return { mode: 'clear', target: tokens[1] ?? '@s' };
            }
            if (tokens[0] === 'give') {
                if (tokens.length < 3) return false;
                return {
                    mode: 'give',
                    target: tokens[1],
                    effect: tokens[2],
                    seconds: tokens[3] ? parseInt(tokens[3], 10) : undefined,
                    amplifier: tokens[4] ? parseInt(tokens[4], 10) : 0,
                    hideParticles: tokens[5] === 'true'
                };
            }
            // legacy syntax: /effect <player> <effect> [seconds] [amplifier] [hideParticles]
            if (tokens.length < 2) return false;
            return {
                mode: 'give',
                target: tokens[0],
                effect: tokens[1],
                seconds: tokens[2] ? parseInt(tokens[2], 10) : undefined,
                amplifier: tokens[3] ? parseInt(tokens[3], 10) : 0,
                hideParticles: tokens[4] === 'true'
            };
        },
        action(params, ctx) {
            const targets = ctx.player ? ctx.player.selectorString(params.target) : serv.selectorString(params.target);
            if (params.mode === 'clear') {
                targets.forEach(e => Object.keys(e.effects).forEach(effectId => {
                    if (e.effects[effectId] !== null)
                        e.removeEffect(Number(effectId));
                }));
                if (ctx.player)
                    ctx.player.chat('Remove all effects from ' + (targets.length === 1 ? (targets[0].type === 'player' ? targets[0].username : 'entity') : 'entities') + '.');
                return;
            }
            let effId = parseInt(params.effect, 10);
            if (isNaN(effId)) {
                const mcData = require('minecraft-data')(options.version);
                const effectNamePascal = (0, change_case_1.pascalCase)((0, utils_1.skipMcPrefix)(params.effect));
                const effect = mcData.effectsByName[effectNamePascal] ?? mcData.effectsByName[effectNamePascal.replace(/^Instant/, 'Instant')];
                if (!effect)
                    throw new user_error_1.default(`Unknown effect ${params.effect}`);
                effId = effect.id;
            }
            const amplifier = Number.isFinite(params.amplifier) ? params.amplifier : 0;
            const seconds = Number.isFinite(params.seconds) ? params.seconds : 30;
            targets.forEach(e => {
                if (effId === 5) {
                    if (e.updateHealth) e.updateHealth(Math.min(e.maxHealth ?? 20, e.health + 4 * (2 ** amplifier)));
                } else if (effId === 6) {
                    serv.hurt?.(e, 6 * (2 ** amplifier), { bypassArmor: true, knockback: 0, source: 'magic' });
                } else {
                    if (e.effects[effId]) e.removeEffect(effId);
                    e.addEffect(effId, {
                        amplifier,
                        duration: seconds * 20 || 30 * 20,
                        particles: !params.hideParticles
                    });
                }
            });
            const chatSelect = (targets.length === 1 ? (targets[0].type === 'player' ? targets[0].username : 'entity') : 'entities');
            if (ctx.player) {
                ctx.player.chat('Gave ' + chatSelect + ' effect ' + params.effect + '(' + amplifier + ') for ' + seconds + ' seconds');
            } else {
                serv.info('Gave ' + chatSelect + ' effect ' + params.effect + '(' + amplifier + ') for ' + seconds + ' seconds');
            }
        }
    });
};
exports.server = server;
