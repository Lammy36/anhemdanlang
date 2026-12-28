#!/usr/bin/env node
// Truth machine: run the same tick-indexed actions against the official Minecraft 1.21.4 server and
// the local flying-squid clone, then compare observable state with readable diffs.
//
// Usage:
//   node scripts/parity-lab.mjs                      # all scenarios
//   node scripts/parity-lab.mjs --scenario fall_damage
//   node scripts/parity-lab.mjs --official-data /path/to/companion-data
//   node scripts/parity-lab.mjs --list
import { createRequire } from 'node:module'
import { once } from 'node:events'
import { Duplex } from 'node:stream'
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureMineflayerNode } from './ensure-mineflayer-node.mjs'

const require = createRequire(import.meta.url)
const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const ensure = ensureMineflayerNode()
if (!ensure.ok) {
  console.error('Cannot run parity lab: ' + ensure.reason)
  process.exit(1)
}
globalThis.__flyingSquidNoConsole = true
const mineflayer = require('mineflayer')
const { WebSocket } = require('ws')
const Vec3 = require('vec3').Vec3
const mcServer = require('flying-squid/dist')
const { createOfficialManager, TARGET_VERSION } = await import('./official-server.mjs')

const VERSION = TARGET_VERSION
const SEED = '12345'
const args = parseArgs(process.argv.slice(2))

function parseArgs (argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) { out._.push(a); continue }
    const key = a.slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) out[key] = true
    else { out[key] = next; i++ }
  }
  return out
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const round = (n, digits = 2) => typeof n === 'number' ? Math.round(n * 10 ** digits) / 10 ** digits : n
const mcData = require('minecraft-data')(VERSION)
const entityHealth = (entity) => {
  if (!entity) return null
  if (typeof entity.health === 'number') return entity.health
  const key = mcData.entitiesByName[entity.name]?.metadataKeys?.indexOf('health') ?? -1
  const value = key >= 0 ? entity.metadata?.[key] : undefined
  return typeof value === 'number' ? value : null
}

async function waitFor (predicate, timeoutMs = 4000, intervalMs = 50, label = 'condition') {
  const start = Date.now()
  for (;;) {
    let value
    try { value = await predicate() } catch { value = false }
    if (value) return value
    if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for ${label}`)
    await sleep(intervalMs)
  }
}

function freePort () {
  return new Promise((resolve, reject) => {
    const net = require('net')
    const s = net.createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port
      s.close(() => resolve(port))
    })
  })
}

async function startLocalWorld () {
  const port = await freePort()
  const dir = mkdtempSync(join(tmpdir(), 'anhem-parity-local-'))
  const server = mcServer.createMCServer({
    'online-mode': false,
    port,
    'logging': false,
    'noConsoleOutput': true,
    'gameMode': 0,
    'difficulty': 2,
    'worldFolder': dir,
    'generation': { name: 'superflat', options: { seed: SEED } },
    'modpe': false,
    'view-distance': 6,
    'everybody-op': true,
    'version': VERSION,
    'max-players': 10,
    'plugins': {},
    'max-entities': 100,
    'keepAlive': false
  })
  await once(server, 'listening')
  return {
    kind: 'local',
    dir,
    server,
    connect: { host: '127.0.0.1', port },
    async stop () {
      try { await server.quit() } catch { }
      await sleep(300)
      try { rmSync(dir, { recursive: true, force: true }) } catch { }
    }
  }
}

async function startOfficialWorld () {
  const dataDir = args['official-data'] ? String(args['official-data']) : join(homedir(), '.anhemdanlang', 'official')
  const manager = createOfficialManager({ dataDir, log: () => { } })
  const status = manager.status()
  if (!status.java.found) throw new Error('Java 21+ not found (needed for the official server). Install Java or set JAVA_HOME.')
  if (!status.jar.valid) throw new Error(`Official ${VERSION} server jar is not downloaded/verified in ${dataDir}. Run: node scripts/official-server.mjs download --data ${dataDir}`)
  if (!status.eula.accepted) throw new Error(`Minecraft EULA is not accepted in ${dataDir}. Run: node scripts/official-server.mjs eula --accept --data ${dataDir}`)
  const world = manager.createWorld({
    name: `parity-${Date.now().toString(36)}`,
    seed: SEED,
    gamemode: 'survival',
    difficulty: 'normal',
    allowCommands: true,
    worldType: 'flat',
    memory: '1G',
    viewDistance: 6,
    simulationDistance: 6
  })
  let started
  try {
    started = await manager.startWorld(world.id)
  } catch (err) {
    await manager.removeWorld(world.id).catch(() => { })
    throw err
  }
  manager.sendCommand(world.id, 'op ParityBot')
  await sleep(400)
  return {
    kind: 'official',
    manager,
    world,
    wsUrl: started.wsUrl,
    connect: { wsUrl: started.wsUrl },
    async stop () {
      try { await manager.stopWorld(world.id) } catch { }
      try { await manager.removeWorld(world.id) } catch { }
    }
  }
}

async function connectBot (target, username) {
  let bot
  if (target.connect.wsUrl) {
    const ws = new WebSocket(target.connect.wsUrl + '?client_mcraft=')
    ws.binaryType = 'nodebuffer'
    await once(ws, 'open')
    const stream = new Duplex({
      read () { },
      write (chunk, _enc, cb) {
        try { ws.send(chunk); cb() } catch (err) { cb(err) }
      },
      final (cb) { try { ws.close() } catch { }; cb() }
    })
    ws.on('message', (data) => stream.push(Buffer.from(data)))
    ws.on('close', () => stream.push(null))
    ws.on('error', (err) => stream.destroy(err))
    bot = mineflayer.createBot({ username, version: VERSION, auth: 'offline', stream, respawn: true })
  } else {
    bot = mineflayer.createBot({ host: target.connect.host, port: target.connect.port, username, version: VERSION, auth: 'offline', respawn: true })
  }
  const installRawHandlers = () => {
    bot._client.on('login', (packet) => {
      bot.game ??= {}
      if (typeof packet.isHardcore === 'boolean') bot.game.hardcore = packet.isHardcore
    })
    bot._client.on('respawn', (packet) => {
      const state = packet.worldState ?? packet
      bot.game ??= {}
      if (typeof state.isHardcore === 'boolean') bot.game.hardcore = state.isHardcore
      else if (typeof packet.isHardcore === 'boolean') bot.game.hardcore = packet.isHardcore
    })
    bot._client.on('difficulty', (packet) => {
      const names = ['peaceful', 'easy', 'normal', 'hard']
      bot.game ??= {}
      bot.game.difficulty = typeof packet.difficulty === 'number' ? names[packet.difficulty] : packet.difficulty
    })
  }
  bot.once('inject_allowed', installRawHandlers)
  const messages = []
  bot.on('messagestr', (m) => { messages.push(m); if (messages.length > 200) messages.shift() })
  bot.on('error', (err) => { if (!bot._parityClosed) console.error(`[${target.kind}] bot error: ${err.message}`) })
  bot.on('kicked', (reason) => { if (!bot._parityClosed) console.error(`[${target.kind}] kicked: ${JSON.stringify(reason)}`) })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`[${target.kind}] timed out waiting for spawn`)), 30000)
    bot.once('spawn', () => { clearTimeout(timer); resolve() })
    bot.once('error', (err) => { clearTimeout(timer); reject(err) })
  })
  // health/food packets arrive just after spawn
  await sleep(700)
  return { bot, messages }
}

const botCtx = (bot, messages) => {
  const username = bot.username
  const chat = async (command, waitMs = 180) => {
    bot.chat(command.startsWith('/') ? command : '/' + command)
    await sleep(waitMs)
  }
  const cmd = (command, waitMs) => chat(command, waitMs)
  const pos = () => bot.entity.position
  const floored = () => pos().floored()
  const blockAt = (dx, dy, dz) => {
    const b = bot.blockAt(floored().offset(dx, dy, dz))
    return b?.name ?? 'unknown'
  }
  const blockAtVec = (v) => bot.blockAt(v)?.name ?? 'unknown'
  const inventory = () => {
    const counts = {}
    for (const item of bot.inventory.items()) counts[item.name] = (counts[item.name] ?? 0) + item.count
    return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)))
  }
  const state = () => ({
    health: round(bot.health, 2),
    food: round(bot.food, 2),
    gameMode: bot.game.gameMode,
    difficulty: bot.game.difficulty,
    hardcore: Boolean(bot.game.hardcore),
    xpLevel: bot.experience?.level ?? 0,
    xpPoints: round(bot.experience?.points ?? 0, 2)
  })
  const clearInventory = async () => {
    await cmd(`/clear ${username}`, 250)
    await waitFor(() => bot.inventory.items().length === 0, 2000, 50, 'inventory clear')
  }
  return { bot, messages, username, chat, cmd, pos, floored, blockAt, blockAtVec, inventory, state, clearInventory, sleep }
}

const scenarios = [
  {
    name: 'baseline',
    description: 'Fresh flat survival world: gamemode, health/food/xp, flat layer column',
    async run (c) {
      await c.sleep(400)
      return {
        gameMode: c.bot.game.gameMode,
        health: round(c.bot.health, 2),
        food: round(c.bot.food, 2),
        xpLevel: c.bot.experience?.level ?? 0,
        xpPoints: round(c.bot.experience?.points ?? 0, 2),
        feetBlock: c.blockAt(0, 0, 0),
        columnBelow: [1, 2, 3, 4, 5].map(d => c.blockAt(0, -d, 0))
      }
    }
  },
  {
    name: 'give_clear',
    description: '/give stacks and /clear removes items',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/give ${c.username} oak_log 4`)
      await waitFor(() => c.inventory().oak_log === 4, 2500, 50, 'oak_log x4')
      const afterGive = c.inventory()
      await c.cmd(`/give ${c.username} oak_log 2`)
      await waitFor(() => c.inventory().oak_log === 6, 2500, 50, 'oak_log x6')
      const afterStack = c.inventory()
      await c.cmd(`/clear ${c.username}`)
      await waitFor(() => Object.keys(c.inventory()).length === 0, 2500, 50, 'inventory empty')
      return { afterGive, afterStack, afterClear: c.inventory() }
    }
  },
  {
    name: 'teleport_coordinates',
    description: '/tp absolute integer and fractional coordinates (vanilla exactness)',
    async run (c) {
      const feet = c.floored()
      const groundY = feet.y - 1
      await c.cmd(`/tp ${c.username} 10 ${groundY + 1} 30`, 350)
      const integerTp = { x: round(c.pos().x, 3), yFromGround: round(c.pos().y - groundY, 3), z: round(c.pos().z, 3) }
      await c.cmd(`/tp ${c.username} 10.25 ${groundY + 1.5} 30.75`, 350)
      const fractionalTp = { x: round(c.pos().x, 3), yFromGround: round(c.pos().y - groundY, 3), z: round(c.pos().z, 3) }
      // back to spawn for later scenarios (relative to current is fine)
      return { integerTp, fractionalTp }
    }
  },
  {
    name: 'mine_place',
    description: 'Survival mining with a pickaxe (drops + durability) and placing a block',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      await c.cmd(`/give ${c.username} stone_pickaxe 1`)
      await waitFor(() => c.inventory().stone_pickaxe === 1, 2500, 50, 'pickaxe')
      const feet = c.floored()
      const target = feet.offset(1, 0, 0)
      await c.cmd(`/setblock ${target.x} ${target.y} ${target.z} stone`)
      await waitFor(() => c.blockAt(1, 0, 0) === 'stone', 2500, 50, 'stone setblock')
      const pickItem = c.bot.inventory.items().find(i => i.name === 'stone_pickaxe')
      await c.bot.equip(pickItem, 'hand')
      const block = c.bot.blockAt(target)
      await c.bot.dig(block)
      await waitFor(() => c.blockAt(1, 0, 0) === 'air', 4000, 50, 'stone broken')
      if (args.verbose) console.log('  after dig', { pos: c.pos(), inv: c.inventory(), entities: Object.values(c.bot.entities).map(e => ({ name: e.name, pos: e.position })) })
      // Vanilla drops land a little away from the block; walk over to collect the item.
      const hasCobble = () => c.bot.inventory.items().some(i => i.name === 'cobblestone')
      const walkStart = Date.now()
      while (!hasCobble() && Date.now() - walkStart < 3500) {
        const drop = Object.values(c.bot.entities).find(e => e.name === 'item' && e.position.distanceTo(c.bot.entity.position) < 6)
        if (!drop) { await c.sleep(50); continue }
        const dx = drop.position.x - c.bot.entity.position.x
        const dz = drop.position.z - c.bot.entity.position.z
        if (args.verbose) console.log('  walk', { bot: c.pos(), drop: drop.position, dist: Math.hypot(dx, dz), inv: c.inventory() })
        if (Math.hypot(dx, dz) < 0.35) {
          c.bot.setControlState('forward', false)
        } else {
          await c.bot.lookAt(drop.position.offset(0, 0.2, 0), true)
          c.bot.setControlState('forward', true)
        }
        await c.sleep(50)
      }
      c.bot.setControlState('forward', false)
      await waitFor(hasCobble, 2000, 50, 'cobblestone pickup')
      // return to the original block center so placement targets are stable across servers
      await c.cmd(`/tp ${c.username} ${feet.x + 0.5} ${feet.y} ${feet.z + 0.5}`, 250)
      await waitFor(() => Math.abs(c.pos().x - (feet.x + 0.5)) < 0.05 && Math.abs(c.pos().z - (feet.z + 0.5)) < 0.05, 1500, 50, 'returned to center')
      await c.sleep(150)
      const afterMine = c.inventory()
      const pick = c.bot.inventory.items().find(i => i.name === 'stone_pickaxe')
      const durabilityAfterMine = pick?.durabilityUsed ?? null
      // place the cobblestone back against the ground next to us
      const placeTarget = feet.offset(2, 0, 0)
      const refPos = placeTarget.offset(0, -1, 0)
      await waitFor(() => c.bot.blockAt(refPos)?.name === 'grass_block', 2500, 50, 'ground ref')
      const cobble = c.bot.inventory.items().find(i => i.name === 'cobblestone')
      await c.bot.equip(cobble, 'hand')
      await c.bot.placeBlock(c.bot.blockAt(refPos), new Vec3(0, 1, 0))
      await waitFor(() => c.blockAt(2, 0, 0) === 'cobblestone', 3000, 50, 'cobblestone placed')
      await c.sleep(250)
      return {
        brokenBlock: c.blockAt(1, 0, 0),
        placedBlock: c.blockAt(2, 0, 0),
        afterMine,
        afterPlace: c.inventory(),
        durabilityAfterMine
      }
    }
  },
  {
    name: 'craft_chain',
    description: '2x2 crafting: logs -> planks -> sticks -> crafting table',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      await c.cmd(`/give ${c.username} oak_log 4`)
      await waitFor(() => c.inventory().oak_log === 4, 2500, 50, 'logs')
      const mcData = require('minecraft-data')(VERSION)
      const planksId = mcData.itemsByName.oak_planks.id
      const sticksId = mcData.itemsByName.stick.id
      const tableId = mcData.itemsByName.crafting_table.id
      const craft = async (id, count, table = null) => {
        for (let attempt = 0; attempt < 3; attempt++) {
          const recipes = c.bot.recipesFor(id, null, 1, table)
          if (!recipes.length) throw new Error('No recipe for ' + id)
          try {
            await c.bot.craft(recipes[0], count, table)
            await c.sleep(250)
            return
          } catch (err) {
            // The official server occasionally applies the click but mineflayer misses the slot update
            // under bridge latency. If the recipe is no longer available, the craft already happened.
            await c.sleep(350)
            if (!c.bot.recipesFor(id, null, 1, table).length) return
            if (attempt === 2) throw err
          }
        }
      }
      await craft(planksId, 4)
      const afterPlanks = c.inventory()
      await craft(sticksId, 1)
      const afterSticks = c.inventory()
      await craft(tableId, 1)
      const afterTable = c.inventory()
      return { afterPlanks, afterSticks, afterTable }
    }
  },
  {
    name: 'fall_damage',
    description: 'Fall 10 blocks in survival and compare health',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      await c.cmd(`/effect clear ${c.username}`)
      await c.cmd(`/gamerule naturalRegeneration false`)
      // reset health to full via instant health? use /effect instant_health or /damage? easiest: heal with /effect
      await c.cmd(`/effect give ${c.username} minecraft:instant_health 1 10`, 300)
      await waitFor(() => c.bot.health >= 19.9, 2000, 50, 'full health')
      const groundY = c.floored().y - 1
      await c.cmd(`/tp ${c.username} ~ ~10 ~`, 100)
      // wait until landed and health settled
      await waitFor(() => c.bot.entity.onGround && c.pos().y <= groundY + 1.01, 4000, 50, 'landed')
      await c.sleep(500)
      return {
        feetAboveGround: round(c.pos().y - groundY, 2),
        health: round(c.bot.health, 2),
        onGround: c.bot.entity.onGround
      }
    }
  },
  {
    name: 'combat_charge',
    description: 'Summon zombie, hit once fully charged with iron sword, then hit again immediately (cooldown scaling)',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      await c.cmd(`/effect clear ${c.username}`)
      await c.cmd(`/effect give ${c.username} minecraft:instant_health 1 10`, 250)
      await c.cmd(`/give ${c.username} iron_sword 1`)
      await waitFor(() => c.inventory().iron_sword === 1, 2500, 50, 'sword')
      const sword = c.bot.inventory.items().find(i => i.name === 'iron_sword')
      await c.bot.equip(sword, 'hand')
      // charge the attack fully before summoning so the mob doesn't walk into us first
      await c.sleep(900)
      const feet = c.floored()
      const zPos = feet.offset(0, 0, -2)
      await c.cmd(`/summon zombie ${zPos.x} ${zPos.y} ${zPos.z} {NoAI:1b}`, 400)
      const zombie = await waitFor(() => Object.values(c.bot.entities).find(e => e.name === 'zombie' && e !== c.bot.entity), 3000, 50, 'zombie entity')
      const healthBefore = entityHealth(zombie)
      c.bot.attack(zombie)
      await c.sleep(120)
      const healthAfterCharged = entityHealth(zombie)
      // immediate second swing while cooldown is near zero
      c.bot.attack(zombie)
      await c.sleep(120)
      const healthAfterUncharged = entityHealth(zombie)
      return {
        zombieHealthBefore: round(healthBefore, 2),
        zombieHealthAfterCharged: round(healthAfterCharged, 2),
        zombieHealthAfterUncharged: round(healthAfterUncharged, 2),
        playerHealth: round(c.bot.health, 2)
      }
    }
  },
  {
    name: 'world_time_rules',
    description: 'Gamerule daylight cycle, /time set, and /difficulty names',
    async run (c) {
      await c.cmd('/gamerule doDaylightCycle false', 200)
      await c.cmd('/time set 6000', 450)
      const t0 = c.bot.time.timeOfDay
      await c.sleep(1100)
      const t1 = c.bot.time.timeOfDay
      await c.cmd('/gamerule doDaylightCycle true', 200)
      await c.cmd('/time set 18000', 500)
      const tNight = c.bot.time.timeOfDay
      await c.cmd('/difficulty hard', 300)
      const diffHard = c.bot.game.difficulty
      await c.cmd('/difficulty normal', 300)
      const diffNormal = c.bot.game.difficulty
      return {
        timeFrozen: Math.abs(t1 - t0) <= 2,
        nightBucket: Math.round(tNight / 100) * 100,
        difficultyHard: diffHard,
        difficultyNormal: diffNormal
      }
    }
  },
  {
    name: 'smelt_iron',
    description: 'Smelt one raw iron with one coal in a furnace and inspect slots after 10 seconds',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      const feet = c.floored()
      const fp = feet.offset(2, 0, 0)
      await c.cmd(`/setblock ${fp.x} ${fp.y} ${fp.z} furnace`, 350)
      await waitFor(() => c.blockAt(2, 0, 0) === 'furnace', 2500, 50, 'furnace placed')
      await c.cmd(`/give ${c.username} raw_iron 1`, 250)
      await c.cmd(`/give ${c.username} coal 1`, 250)
      await waitFor(() => c.inventory().raw_iron === 1 && c.inventory().coal === 1, 2500, 50, 'smelt inputs')
      const furnace = await c.bot.openFurnace(c.bot.blockAt(fp))
      const raw = c.bot.inventory.items().find(i => i.name === 'raw_iron')
      const coal = c.bot.inventory.items().find(i => i.name === 'coal')
      await furnace.putInput(raw.type, null, 1)
      await furnace.putFuel(coal.type, null, 1)
      await c.sleep(11200)
      const out = furnace.outputItem()
      const inp = furnace.inputItem()
      const fuel = furnace.fuelItem()
      await furnace.close()
      await c.sleep(200)
      return {
        output: out ? { name: out.name, count: out.count } : null,
        input: inp ? { name: inp.name, count: inp.count } : null,
        fuel: fuel ? { name: fuel.name, count: fuel.count } : null,
        inventory: c.inventory()
      }
    }
  },
  {
    name: 'eat_gate',
    description: 'Food is gated at full hunger, golden apple is always edible, and eating restores hunger',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      await c.cmd(`/effect clear ${c.username}`, 200)
      await c.cmd(`/give ${c.username} cooked_beef 1`, 250)
      await c.cmd(`/give ${c.username} golden_apple 1`, 250)
      await waitFor(() => c.inventory().cooked_beef === 1 && c.inventory().golden_apple === 1, 2500, 50, 'food items')
      const useHeld = () => c.bot._client.write('use_item', { hand: 0, sequence: c.bot._nextSequence(), rotation: { x: 0, y: 0 } })
      const beef = c.bot.inventory.items().find(i => i.name === 'cooked_beef')
      await c.bot.equip(beef, 'hand')
      await c.sleep(100)
      useHeld()
      await c.sleep(1400)
      const beefAtFull = c.inventory().cooked_beef ?? 0
      const apple = c.bot.inventory.items().find(i => i.name === 'golden_apple')
      await c.bot.equip(apple, 'hand')
      await c.sleep(100)
      useHeld()
      await c.sleep(2300)
      const appleAfter = c.inventory().golden_apple ?? 0
      const effectsAfterApple = Object.values(c.bot.entity.effects ?? {})
        .map(e => mcData.effects[e.id]?.name ?? String(e.id)).sort()
      await c.cmd(`/effect give ${c.username} minecraft:hunger 6 200`, 250)
      await waitFor(() => c.bot.food <= 17, 8000, 100, 'hunger reduced food')
      await c.cmd(`/effect clear ${c.username}`, 250)
      await c.sleep(200)
      const foodWasReduced = c.bot.food < 20
      const beef2 = c.bot.inventory.items().find(i => i.name === 'cooked_beef')
      await c.bot.equip(beef2, 'hand')
      await c.sleep(100)
      useHeld()
      await c.sleep(2300)
      return {
        beefAtFull,
        appleAfter,
        effectsAfterApple,
        foodWasReduced,
        foodRestoredToFull: c.bot.food >= 19.9,
        beefAfterHungry: c.inventory().cooked_beef ?? 0
      }
    }
  },
  {
    name: 'natural_spawn_night',
    description: 'Hostile mobs spawn naturally at night on a superflat world and not during the day',
    async run (c) {
      const nightOnly = new Set(['zombie', 'skeleton', 'creeper', 'spider', 'witch', 'enderman'])
      const hostiles = () => Object.values(c.bot.entities)
        .filter(e => e && e !== c.bot.entity && e.position && e.position.distanceTo(c.bot.entity.position) <= 128)
        .filter(e => nightOnly.has(e.name))
        .map(e => e.name)
      await c.cmd('/gamerule doMobSpawning true', 120)
      await c.cmd('/gamerule doDaylightCycle false', 120)
      await c.cmd('/kill @e[type=!player]', 120)
      await c.cmd('/time set 18000', 150)
      let night = []
      try {
        night = await waitFor(() => { const h = hostiles(); return h.length > 0 ? h : false }, 12000, 150, 'night hostile spawn')
      } catch { night = [] }
      const nightSpawned = night.length > 0
      await c.cmd('/kill @e[type=!player]', 150)
      await c.cmd('/time set 6000', 150)
      await c.sleep(3500)
      const day = hostiles()
      return { nightSpawned, daySpawned: day.length > 0 }
    }
  },
  {
    name: 'falling_sand',
    description: 'Sand placed in the air falls to the ground under gravity',
    async run (c) {
      const base = c.floored()
      const x = base.x + 2, z = base.z + 2
      const groundY = base.y
      const startY = groundY + 6
      await c.cmd(`/fill ${x} ${groundY} ${z} ${x} ${startY - 1} ${z} air`, 150)
      await c.cmd(`/setblock ${x} ${startY} ${z} sand`, 150)
      await c.sleep(2500)
      const top = c.bot.blockAt(new Vec3(x, startY, z))?.name ?? 'unknown'
      const ground = c.bot.blockAt(new Vec3(x, groundY, z))?.name ?? 'unknown'
      return { top, ground }
    }
  },
  {
    name: 'damage_armor',
    description: 'Full iron armor reduces a 10-point mob_attack /damage hit using the 1.21.4 armor formula',
    async run (c) {
      await c.clearInventory()
      await c.cmd(`/gamemode survival ${c.username}`)
      await c.cmd(`/effect clear ${c.username}`, 200)
      await c.cmd('/gamerule naturalRegeneration false', 150)
      await c.cmd(`/effect give ${c.username} minecraft:instant_health 1 10`, 300)
      await waitFor(() => c.bot.health >= 19.9, 2000, 50, 'full health')
      const pieces = [['iron_helmet', 'head'], ['iron_chestplate', 'torso'], ['iron_leggings', 'legs'], ['iron_boots', 'feet']]
      for (const [item] of pieces) await c.cmd(`/give ${c.username} ${item} 1`, 150)
      await waitFor(() => c.bot.inventory.items().length >= 4, 2500, 50, 'armor items')
      for (const [item, dest] of pieces) {
        const it = c.bot.inventory.items().find(i => i.name === item)
        await c.bot.equip(it, dest)
        await c.sleep(100)
      }
      await c.sleep(300)
      const healthBefore = round(c.bot.health, 2)
      await c.cmd(`/damage ${c.username} 10 minecraft:mob_attack`, 600)
      await waitFor(() => c.bot.health < healthBefore - 0.1, 2000, 50, 'damage applied')
      return { healthBefore, healthAfterArmor: round(c.bot.health, 2) }
    }
  }
]

function compareValues (official, local, path = '', diffs = [], tolerance = 0.05) {
  if (typeof official === 'number' && typeof local === 'number') {
    if (Math.abs(official - local) > tolerance) diffs.push({ path, official, local, delta: round(local - official, 4) })
    return diffs
  }
  if (official === null || local === null || official === undefined || local === undefined) {
    if (official !== local) diffs.push({ path, official, local })
    return diffs
  }
  if (typeof official !== typeof local) {
    diffs.push({ path, official, local })
    return diffs
  }
  if (Array.isArray(official) || Array.isArray(local)) {
    if (!Array.isArray(official) || !Array.isArray(local)) {
      diffs.push({ path, official, local })
      return diffs
    }
    const len = Math.max(official.length, local.length)
    for (let i = 0; i < len; i++) compareValues(official[i], local[i], `${path}[${i}]`, diffs, tolerance)
    return diffs
  }
  if (typeof official === 'object') {
    const keys = new Set([...Object.keys(official), ...Object.keys(local)])
    for (const key of keys) compareValues(official[key], local[key], path ? `${path}.${key}` : key, diffs, tolerance)
    return diffs
  }
  if (official !== local) diffs.push({ path, official, local })
  return diffs
}

async function runScenarioOnWorld (scenario, target, username) {
  const { bot, messages } = await connectBot(target, username)
  const c = botCtx(bot, messages)
  try {
    // Every scenario starts from a clean, full-health, non-creative survival state and a known position.
    if (target.kind === 'official') {
      target.manager.sendCommand(target.world.id, `op ${username}`)
      await sleep(400)
    }
    await c.cmd(`/gamemode survival ${username}`, 150)
    // Respawn to reset health, food, fire/effects and inventory deterministically.
    const respawned = new Promise(resolve => bot.once('spawn', resolve))
    c.bot.chat(`/kill ${username}`)
    await Promise.race([respawned, sleep(4000)])
    await sleep(500)
    await c.cmd(`/gamemode survival ${username}`, 150)
    await c.cmd(`/clear ${username}`, 200)
    // Wait for flat ground/chunks to be loaded and the player to be standing on it.
    await waitFor(() => {
      const b = bot.blockAt(bot.entity.position.offset(0, -1, 0).floored())
      return b && b.name !== 'air' && bot.entity.onGround
    }, 6000, 100, 'player grounded')
    // Deterministic scenario baseline: daytime, clear weather, normal difficulty, no leftover mobs.
    await c.cmd('/gamerule doDaylightCycle true', 60)
    await c.cmd('/time set 1000', 100)
    await c.cmd('/weather clear', 60)
    await c.cmd('/difficulty normal', 80)
    await c.cmd('/kill @e[type=!player]', 100)
    const value = await scenario.run(c)
    return { value }
  } catch (err) {
    return { error: err.message }
  } finally {
    bot._parityClosed = true
    try { bot.quit() } catch { }
    await sleep(150)
  }
}

async function main () {
  if (args.list) {
    for (const s of scenarios) console.log(`${s.name}\t${s.description}`)
    return
  }
  const selected = args.scenario ? scenarios.filter(s => s.name === String(args.scenario)) : scenarios
  if (!selected.length) throw new Error(`Unknown scenario: ${args.scenario}`)
  const username = 'ParityBot'
  const targetKind = args.target ? String(args.target) : 'both'
  if (!['both', 'official', 'local'].includes(targetKind)) throw new Error(`Unknown --target: ${targetKind}`)
  const officialWorld = targetKind === 'local' ? null : await startOfficialWorld()
  const localWorld = targetKind === 'official' ? null : await startLocalWorld()
  const results = []
  let mismatches = 0
  try {
    for (const scenario of selected) {
      process.stdout.write(`\n=== ${scenario.name}: ${scenario.description} ===\n`)
      const official = officialWorld ? await runScenarioOnWorld(scenario, officialWorld, username) : { skipped: true }
      const local = localWorld ? await runScenarioOnWorld(scenario, localWorld, username) : { skipped: true }
      let diffs = []
      if (official.skipped || local.skipped) {
        if (official.error) console.log(`  official ERROR: ${official.error}`)
        if (local.error) console.log(`  local    ERROR: ${local.error}`)
        console.log(`  official: ${JSON.stringify(official.error ? { error: official.error } : official.value ?? { skipped: true })}`)
        console.log(`  local   : ${JSON.stringify(local.error ? { error: local.error } : local.value ?? { skipped: true })}`)
        results.push({ scenario: scenario.name, description: scenario.description, official, local, diffs, match: false })
        continue
      }
      if (official.error || local.error) {
        if (official.error) console.log(`  official ERROR: ${official.error}`)
        if (local.error) console.log(`  local    ERROR: ${local.error}`)
        diffs = [{ path: 'error', official: official.error ?? official.value, local: local.error ?? local.value }]
      } else {
        diffs = compareValues(official.value, local.value)
      }
      mismatches += diffs.length
      console.log(`  official: ${JSON.stringify(official.error ? { error: official.error } : official.value)}`)
      console.log(`  local   : ${JSON.stringify(local.error ? { error: local.error } : local.value)}`)
      if (diffs.length) {
        console.log('  DIFFS:')
        for (const d of diffs) console.log(`    - ${d.path}: official=${JSON.stringify(d.official)} local=${JSON.stringify(d.local)}${d.delta !== undefined ? ` (delta ${d.delta})` : ''}`)
      } else {
        console.log('  MATCH')
      }
      results.push({ scenario: scenario.name, description: scenario.description, official, local, diffs, match: diffs.length === 0 })
    }
  } finally {
    await Promise.all([officialWorld?.stop(), localWorld?.stop()].filter(Boolean))
  }
  const report = { version: VERSION, seed: SEED, generatedAt: new Date().toISOString(), scenarios: results }
  const outDir = join(repoRoot, 'parity-results')
  mkdirSync(outDir, { recursive: true })
  const outPath = join(outDir, 'latest.json')
  writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n')
  console.log(`\n${selected.length - results.filter(r => !r.match).length}/${selected.length} scenarios matched; ${mismatches} differing fields. Report: ${outPath}`)
  if (mismatches > 0 && !args['no-fail']) process.exitCode = 1
}

main().catch((err) => {
  console.error(err?.stack ?? err)
  process.exit(1)
})
