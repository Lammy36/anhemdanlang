"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.server = void 0;
// setTimeout is at least 4 ms in browsers when it is repeated
const nextTask = () => new Promise(resolve => { typeof setImmediate === 'function' ? setImmediate(resolve) : setTimeout(resolve, 0); });
const hashSeed = (seed) => {
    let h = 2166136261 >>> 0;
    const s = String(seed ?? '0');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
};
const mulberry32 = (a) => {
    return () => {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};
const server = function (serv) {
    serv.tickCount = 0;
    serv.lastTickTime = 0;
    serv.tps = 20;
    // Gameplay randomness is deterministic per world seed (like Java's RandomSource).
    const seedRandom = (seed) => {
        const rng = mulberry32(hashSeed(seed));
        serv._rngState = hashSeed(seed);
        serv.random = rng;
        serv.randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
        serv.randFloat = () => rng();
        serv.randChance = (chance) => rng() < chance;
    };
    seedRandom(serv.options?.seed ?? serv.options?.generation?.options?.seed ?? serv.seed ?? 0);
    serv.on('seed', (seed) => { if (serv._rngSeedApplied !== true) { serv._rngSeedApplied = true; seedRandom(seed); } });
    let ticksPerSecond = 20;
    let accumulator = 0;
    let lastWall = 0;
    const emitTick = (delta) => {
        serv.tickCount++;
        serv.emit('tick', delta, serv.tickCount);
    };
    serv.setTickInterval = perSecond => {
        ticksPerSecond = perSecond;
        serv.tps = perSecond;
        serv.stopTickInterval();
        const step = 1000 / ticksPerSecond;
        const maxCatchUp = Math.max(1, Math.ceil(ticksPerSecond / 5));
        accumulator = 0;
        lastWall = Date.now();
        serv.tickInterval = serv.setInterval(() => {
            const now = Date.now();
            let elapsed = now - lastWall;
            lastWall = now;
            if (elapsed > 1000) elapsed = 1000;
            accumulator += elapsed;
            let ran = 0;
            while (accumulator >= step - 0.5 && ran < maxCatchUp) {
                accumulator -= step;
                ran++;
                emitTick(1 / ticksPerSecond);
            }
            if (accumulator < 0) accumulator = 0;
        }, step);
    };
    serv.stopTickInterval = () => {
        if (serv.tickInterval)
            clearInterval(serv.tickInterval);
        serv.tickInterval = null;
    };
    let running = Promise.resolve();
    serv.runTicks = count => {
        const run = async () => {
            const { tickInterval } = serv;
            serv.stopTickInterval();
            for (let i = 0; i < count; i++) {
                emitTick(1 / 20);
                // what the tick started (blocks, entities) is done before the next one
                await nextTask();
            }
            serv.lastTickTime = Date.now();
            if (tickInterval && !serv.tickInterval)
                serv.setTickInterval(ticksPerSecond);
        };
        running = running.then(run);
        return running;
    };
    serv.setTickInterval(20);
};
exports.server = server;
