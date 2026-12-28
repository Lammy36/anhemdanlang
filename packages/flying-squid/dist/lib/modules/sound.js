"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entity = exports.player = exports.server = void 0;
exports.resourceSoundName = resourceSoundName;
const utils_1 = require("../utils");
const vec3_1 = require("vec3");
/** 1.8 sound names flying-squid uses, as resource names (1.9+) */
const LEGACY_SOUNDS = {
    'random.pop': 'entity.item.pickup',
    'game.player.hurt': 'entity.player.hurt',
    'random.chestopen': 'block.chest.open',
    'random.chestclosed': 'block.chest.close'
};
const DIG_GROUP = { cloth: 'wool', stone: 'stone', wood: 'wood', grass: 'grass', gravel: 'gravel', sand: 'sand', snow: 'snow', glass: 'glass' };
const NOTE_INSTRUMENT = { bd: 'basedrum', bassattack: 'bass' };
/** sound categories by number (1.19.3+ packets take the name) */
const SOUND_SOURCES = ['master', 'music', 'record', 'weather', 'block', 'hostile', 'neutral', 'player', 'ambient', 'voice'];
/** `dig.stone` -> `block.stone.place`, `note.harp` -> `block.note_block.harp` (1.13+) / `block.note.harp`; resource names pass unchanged */
function resourceSoundName(name, flattening) {
    const legacy = LEGACY_SOUNDS[name];
    if (legacy)
        return legacy;
    const dig = /^dig\.(\w+)$/.exec(name);
    if (dig)
        return `block.${DIG_GROUP[dig[1]] ?? 'stone'}.place`;
    const note = /^note\.(\w+)$/.exec(name);
    if (note)
        return `block.${flattening ? 'note_block' : 'note'}.${NOTE_INSTRUMENT[note[1]] ?? note[1]}`;
    return name;
}
const server = function (serv) {
    // what the sound packets of this version look like (protocol schema of minecraft-data)
    const toClient = serv.mcData?.protocol?.play?.toClient?.types ?? {};
    const effectFields = toClient.packet_sound_effect?.[1] ?? [];
    const namedFields = toClient.packet_named_sound_effect?.[1];
    /** 1.19.3+: `sound` is an ItemSoundHolder ({ data: { soundName } } for a sound given by name) */
    const soundHolder = effectFields.some(f => f.name === 'sound');
    /** pitch is a float since 1.9 (a byte, pitch * 63, before) */
    const floatPitch = (soundHolder ? effectFields : namedFields ?? effectFields).find(f => f.name === 'pitch')?.type === 'f32';
    const resourceNames = serv.supportFeature('playsoundUsesResourceLocation');
    const flattening = serv.supportFeature('theFlattening');
    serv.playSound = (sound, world, position, { whitelist, blacklist = [], radius = 32, volume = 1.0, pitch = 1.0, soundCategory = 0, saveId, customClientOptions } = {}) => {
        const players = (typeof whitelist !== 'undefined'
            ? (whitelist instanceof Array ? whitelist : [whitelist])
            : serv.getNearby({
                world,
                position: position,
                radius
            }));
        // Add custom options to sound name if provided
        let finalSoundName = resourceNames ? resourceSoundName(sound, flattening) : sound;
        if (customClientOptions) {
            finalSoundName = `${sound}(${JSON.stringify(customClientOptions)})`;
        }
        // Save sound info if saveId provided for each player
        if (saveId) {
            const targetPlayers = players.filter(player => blacklist.indexOf(player) === -1);
            targetPlayers.forEach(player => {
                player.savedSounds[saveId] = {
                    soundName: sound,
                    soundCategory
                };
            });
        }
        players.filter(player => blacklist.indexOf(player) === -1)
            .forEach(player => {
            // fixed point, 1/8 block (positions are in blocks; the old 1/32 scaling put every sound near 0 0 0)
            const at = position ?? player.position;
            const x = Math.floor(at.x * 8);
            const y = Math.floor(at.y * 8);
            const z = Math.floor(at.z * 8);
            const packetPitch = floatPitch ? pitch : Math.round(pitch * 63);
            if (soundHolder) {
                player._client.write('sound_effect', {
                    sound: { data: { soundName: finalSoundName, fixedRange: undefined } },
                    soundCategory: typeof soundCategory === 'number' ? (SOUND_SOURCES[soundCategory] ?? 'master') : soundCategory,
                    x,
                    y,
                    z,
                    volume,
                    pitch: packetPitch,
                    seed: 0
                });
            }
            else {
                // only packet still in fixed position in all versions
                player._client.write('named_sound_effect', {
                    soundName: finalSoundName,
                    soundCategory,
                    x,
                    y,
                    z,
                    volume,
                    pitch: packetPitch,
                    seed: 0
                });
            }
        });
    };
    serv.playNoteBlock = (pitch, world, position, { instrument = 'harp', particle = true } = {}) => {
        if (particle) {
            serv.emitParticle(23, world, position.clone().add(new vec3_1.Vec3(0.5, 1.5, 0.5)), {
                count: 1,
                size: new vec3_1.Vec3(0, 0, 0)
            });
        }
        serv.playSound('note.' + instrument, world, position, { pitch: serv.getNote(pitch) });
    };
    serv.getNote = note => 0.5 * Math.pow(Math.pow(2, 1 / 12), note);
    serv.stopSound = (soundId, targetPlayers) => {
        // If targetPlayers provided, stop sound only for them
        // Otherwise stop for all players who have this sound saved
        const players = targetPlayers || serv.players;
        players.forEach(player => {
            const soundInfo = player.savedSounds[soundId];
            if (soundInfo) {
                player._client.write('stop_sound', {
                    flags: 3, // Both source and sound
                    source: soundInfo.soundCategory,
                    sound: soundInfo.soundName,
                    seed: 0
                });
                delete player.savedSounds[soundId];
            }
        });
    };
    serv.commands.add({
        base: 'playsoundforall',
        info: 'to play sound for everyone',
        usage: '/playsoundforall <sound_name> [volume] [pitch]',
        tab: ['sound', 'number', 'number'],
        onlyPlayer: true,
        op: true,
        parse(str) {
            const results = str.match(/([^ ]+)(?: ([^ ]+))?(?: ([^ ]+))?/);
            if (!results)
                return false;
            return {
                sound_name: (0, utils_1.skipMcPrefix)(results[1]),
                volume: results[2] ? parseFloat(results[2]) : 1.0,
                pitch: results[3] ? parseFloat(results[3]) : 1.0
            };
        },
        action(action, ctx) {
            ctx.player.chat('Playing "' + action.sound_name + '" (volume: ' + action.volume + ', pitch: ' + action.pitch + ')');
            serv.playSound(action.sound_name, ctx.player.world, ctx.player.position, { volume: action.volume, pitch: action.pitch });
        }
    });
    serv.commands.add({
        base: 'playsound',
        info: 'to play sound for yourself',
        usage: '/playsound <sound_name> [volume] [pitch]',
        tab: ['sound', 'number', 'number'],
        onlyPlayer: true,
        op: true,
        parse(str) {
            const results = str.match(/([^ ]+)(?: ([^ ]+))?(?: ([^ ]+))?/);
            if (!results)
                return false;
            return {
                sound_name: (0, utils_1.skipMcPrefix)(results[1]),
                volume: results[2] ? parseFloat(results[2]) : 1.0,
                pitch: results[3] ? parseFloat(results[3]) : 1.0
            };
        },
        action(action, ctx) {
            ctx.player.chat('Playing "' + action.sound_name + '" (volume: ' + action.volume + ', pitch: ' + action.pitch + ')');
            ctx.player.playSound(action.sound_name, { volume: action.volume, pitch: action.pitch });
        }
    });
};
exports.server = server;
const player = function (player, serv) {
    // Initialize player's saved sounds storage
    player.savedSounds = {};
    player.playSound = (sound, opt = {}) => {
        // If saveId is provided, store the sound in player's storage
        if (opt.saveId) {
            player.savedSounds[opt.saveId] = {
                soundName: sound,
                soundCategory: opt.soundCategory || 0
            };
        }
        serv.playSound(sound, player.world, null, { ...opt, whitelist: player });
    };
    player.stopSound = (soundId) => {
        if (soundId) {
            // Stop specific sound if it exists in player's saved sounds
            const soundInfo = player.savedSounds[soundId];
            if (soundInfo) {
                player._client.write('stop_sound', {
                    flags: 3, // Both source and sound
                    source: soundInfo.soundCategory,
                    sound: soundInfo.soundName,
                    seed: 0
                });
                delete player.savedSounds[soundId];
            }
        }
        else {
            // Stop all sounds
            player._client.write('stop_sound', {
                flags: 0, // Stop all sounds
                seed: 0
            });
            // Clear saved sounds storage
            player.savedSounds = {};
        }
    };
    // player.on('placeBlock_cancel', async ({ reference }, cancel) => {
    //   if (player.crouching) return
    //   const id = await player.world.getBlockType(reference)
    //   if (id !== 25) return
    //   cancel(false)
    //   if (!player.world.blockEntityData[reference.toString()]) player.world.blockEntityData[reference.toString()] = {}
    //   const data = player.world.blockEntityData[reference.toString()]
    //   if (typeof data.note === 'undefined') data.note = -1
    //   data.note++
    //   data.note %= 25
    //   serv.playNoteBlock(data.note, player.world, reference)
    // })
    // player.on('dig_cancel', async ({ position }, cancel) => {
    //   const id = await player.world.getBlockType(position)
    //   if (id !== 25) return
    //   cancel(false)
    //   if (!player.world.blockEntityData[position.toString()]) player.world.blockEntityData[position.toString()] = {}
    //   const data = player.world.blockEntityData[position.toString()]
    //   if (typeof data.note === 'undefined') data.note = 0
    //   serv.playNoteBlock(data.note, player.world, position)
    // })
};
exports.player = player;
const entity = function (entity, serv) {
    entity.playSoundAtSelf = (sound, opt = {}) => {
        serv.playSound(sound, entity.world, entity.position, opt);
    };
};
exports.entity = entity;
