"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.teleportAngles = teleportAngles;
exports.displayText = displayText;
function teleportAngles(serv, entity) {
    const player = entity.type === 'player';
    const yaw = entity.yawDeg ?? entity.yaw ?? 0;
    const pitch = entity.pitch ?? 0;
    const byte = (degrees) => Math.floor(degrees * 256 / 360) << 24 >> 24;
    if (serv.mcData.version['>=']('1.21.2')) {
        return { dx: 0, dy: 0, dz: 0, flags: {}, yaw: player ? entity.yaw * 360 / 256 : yaw, pitch: player ? pitch * 360 / 256 : pitch };
    }
    return { yaw: player ? entity.yaw : byte(yaw), pitch: player ? pitch : byte(pitch) };
}
function displayText(serv, text) {
    if (serv.mcData.version['>=']('1.20.3'))
        return { type: 'string', value: text };
    return serv.mcData.version['>=']('1.13') ? JSON.stringify({ text }) : text;
}
