#!/usr/bin/env node
/**
 * Official Minecraft Java Edition 1.21.4 server companion for anhemdanlang.
 *
 * Downloads the official server from Mojang metadata (sha1 verified), records EULA acceptance,
 * manages worlds, starts/stops Java servers, and bridges their TCP protocol to the browser over
 * WebSocket (the protocol src/mineflayer/websocket-core.ts speaks).
 *
 * Usage:
 *   node scripts/official-server.mjs serve [--port 8090] [--data DIR]
 *   node scripts/official-server.mjs download
 *   node scripts/official-server.mjs eula --accept
 *   node scripts/official-server.mjs create --name "My World" [--seed 12345] [--gamemode survival]
 *        [--difficulty normal] [--hardcore] [--allow-commands] [--world-type normal|flat|large_biomes|amplified]
 *        [--memory 2G] [--view-distance 8] [--simulation-distance 6]
 *   node scripts/official-server.mjs list
 *   node scripts/official-server.mjs start <worldId>   (foreground; prints ws:// URL)
 *   node scripts/official-server.mjs stop <worldId>
 *   node scripts/official-server.mjs remove <worldId>
 */
import { createServer } from 'node:http'
import { createServer as createNetServer, createConnection } from 'node:net'
import { createHash, randomUUID } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync, statSync, rmSync, createReadStream, renameSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..')
export const TARGET_VERSION = '1.21.4'
const VERSION_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const EULA_URL = 'https://aka.ms/MinecraftEULA'

const parseArgs = (argv) => {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next !== undefined && !next.startsWith('--')) {
        out[key] = next
        i++
      } else {
        out[key] = true
      }
    } else {
      out._.push(a)
    }
  }
  return out
}

const defaultDataDir = () => process.env.ANHEMDANLANG_OFFICIAL_DATA
  ? path.resolve(process.env.ANHEMDANLANG_OFFICIAL_DATA)
  : path.join(homedir(), '.anhemdanlang', 'official')

export const createOfficialManager = ({ dataDir = defaultDataDir(), log = (...args) => console.log(...args) } = {}) => {
  mkdirSync(dataDir, { recursive: true })
  const jarPath = path.join(dataDir, `server-${TARGET_VERSION}.jar`)
  const metaPath = path.join(dataDir, 'server-meta.json')
  const eulaRecordPath = path.join(dataDir, 'eula-accepted.json')
  const worldsPath = path.join(dataDir, 'worlds.json')
  const worldsDir = path.join(dataDir, 'worlds')
  mkdirSync(worldsDir, { recursive: true })

  /** @type {Map<string, { process?: import('node:child_process').ChildProcess, bridge?: import('ws').WebSocketServer, wsUrl?: string, javaPort?: number, bridgePort?: number, logs: string[], stopping?: boolean, ready?: boolean, readyPromise?: Promise<void>, exitCode?: number | null }>} */
  const runtimes = new Map()

  const readJson = (file, fallback) => {
    try {
      return JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      return fallback
    }
  }
  const writeJson = (file, value) => {
    const tmp = `${file}.tmp-${process.pid}`
    writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n')
    renameSync(tmp, file)
  }

  const javaInfo = () => {
    const candidates = []
    if (process.env.JAVA_HOME) candidates.push(path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java'))
    candidates.push(process.platform === 'win32' ? 'java.exe' : 'java')
    for (const cmd of candidates) {
      try {
        const res = spawnSync(cmd, ['-version'], { encoding: 'utf8', timeout: 5000 })
        if (res.status === 0) {
          const text = `${res.stdout ?? ''}\n${res.stderr ?? ''}`
          const version = /version "([^"]+)"/.exec(text)?.[1] ?? 'unknown'
          return { found: true, command: cmd, version }
        }
      } catch { }
    }
    return { found: false, command: null, version: null }
  }

  const getJarState = () => {
    const meta = readJson(metaPath, null)
    const exists = existsSync(jarPath)
    let valid = false
    if (exists && meta?.sha1) {
      try {
        valid = sha1File(jarPath) === meta.sha1
      } catch { }
    }
    return {
      exists,
      valid,
      path: jarPath,
      version: meta?.version ?? TARGET_VERSION,
      sha1: meta?.sha1,
      size: exists ? statSync(jarPath).size : 0,
      url: meta?.url
    }
  }

  const sha1File = (file) => {
    const hash = createHash('sha1')
    const fd = readFileSync(file)
    hash.update(fd)
    return hash.digest('hex')
  }

  const eulaState = () => {
    const record = readJson(eulaRecordPath, null)
    return {
      accepted: Boolean(record?.accepted),
      acceptedAt: record?.acceptedAt,
      version: record?.version,
      url: EULA_URL
    }
  }

  const acceptEula = ({ acceptedBy = 'player' } = {}) => {
    const record = {
      accepted: true,
      acceptedAt: new Date().toISOString(),
      acceptedBy,
      version: TARGET_VERSION,
      url: EULA_URL
    }
    writeJson(eulaRecordPath, record)
    return record
  }

  const downloadJar = async ({ onProgress } = {}) => {
    const manifestRes = await fetch(VERSION_MANIFEST_URL)
    if (!manifestRes.ok) throw new Error(`Failed to fetch Mojang version manifest: HTTP ${manifestRes.status}`)
    const manifest = await manifestRes.json()
    const versionEntry = manifest.versions?.find(v => v.id === TARGET_VERSION)
    if (!versionEntry?.url) throw new Error(`Minecraft ${TARGET_VERSION} not found in Mojang version manifest`)
    const versionRes = await fetch(versionEntry.url)
    if (!versionRes.ok) throw new Error(`Failed to fetch version metadata: HTTP ${versionRes.status}`)
    const versionJson = await versionRes.json()
    const serverDownload = versionJson.downloads?.server
    if (!serverDownload?.url || !serverDownload?.sha1) throw new Error('Official server download metadata is missing')
    const tmpPath = `${jarPath}.download-${process.pid}`
    log(`Downloading official Minecraft ${TARGET_VERSION} server (${(serverDownload.size / 1024 / 1024).toFixed(1)} MB)...`)
    const res = await fetch(serverDownload.url)
    if (!res.ok) throw new Error(`Failed to download server jar: HTTP ${res.status}`)
    const total = Number(res.headers.get('content-length')) || serverDownload.size || 0
    let received = 0
    const hash = createHash('sha1')
    await new Promise((resolve, reject) => {
      const out = createWriteStream(tmpPath)
      const reader = res.body.getReader()
      const pump = async () => {
        try {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            const chunk = Buffer.from(value)
            received += chunk.length
            hash.update(chunk)
            if (!out.write(chunk)) await new Promise(r => out.once('drain', r))
            onProgress?.({ received, total })
          }
          out.end(() => resolve())
        } catch (err) {
          out.destroy()
          reject(err)
        }
      }
      void pump()
    })
    const digest = hash.digest('hex')
    if (digest !== serverDownload.sha1) {
      rmSync(tmpPath, { force: true })
      throw new Error(`Server jar sha1 mismatch: expected ${serverDownload.sha1}, got ${digest}`)
    }
    if (existsSync(jarPath)) rmSync(jarPath, { force: true })
    renameSync(tmpPath, jarPath)
    const meta = {
      version: TARGET_VERSION,
      sha1: serverDownload.sha1,
      size: serverDownload.size,
      url: serverDownload.url,
      downloadedAt: new Date().toISOString(),
      manifestUrl: VERSION_MANIFEST_URL,
      versionMetadataUrl: versionEntry.url
    }
    writeJson(metaPath, meta)
    log(`Downloaded ${jarPath} (sha1 verified: ${digest})`)
    return meta
  }

  const ensureJar = async (options = {}) => {
    const state = getJarState()
    if (state.exists && state.valid) return state
    if (state.exists && !state.valid) log('Existing server jar failed sha1 verification; downloading again')
    await downloadJar(options)
    return getJarState()
  }

  const getWorlds = () => readJson(worldsPath, [])
  const saveWorlds = (worlds) => writeJson(worldsPath, worlds)
  const findWorld = (id) => getWorlds().find(w => w.id === id)

  const slugify = (name) => {
    const base = String(name || 'world').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'world'
    return base.slice(0, 32)
  }

  const createWorld = ({ name, seed = '', gamemode = 'survival', difficulty = 'normal', hardcore = false, allowCommands = false, worldType = 'normal', memory = '2G', viewDistance = 8, simulationDistance = 6 } = {}) => {
    if (!name || !String(name).trim()) throw new Error('World name is required')
    const id = `${slugify(name)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const dir = path.join(worldsDir, id)
    mkdirSync(dir, { recursive: true })
    const worlds = getWorlds()
    const meta = {
      id,
      name: String(name).trim(),
      dir,
      createdAt: new Date().toISOString(),
      lastPlayedAt: null,
      seed: seed === '' || seed === undefined ? '' : String(seed),
      gamemode,
      difficulty,
      hardcore: Boolean(hardcore),
      allowCommands: Boolean(allowCommands),
      worldType,
      memory: String(memory),
      viewDistance: Number(viewDistance) || 8,
      simulationDistance: Number(simulationDistance) || 6,
      version: TARGET_VERSION,
      onlineMode: false,
      eulaAcceptedAt: null
    }
    writeServerProperties(meta)
    worlds.unshift(meta)
    saveWorlds(worlds)
    return meta
  }

  const writeServerProperties = (meta) => {
    const properties = {
      'server-port': meta.javaPort ?? 25565,
      'server-ip': '127.0.0.1',
      'online-mode': 'false',
      'enforce-secure-profile': 'false',
      'max-players': '10',
      'motd': `Official ${TARGET_VERSION} - ${meta.name}`,
      'gamemode': meta.gamemode ?? 'survival',
      'difficulty': meta.difficulty ?? 'normal',
      'hardcore': meta.hardcore ? 'true' : 'false',
      'pvp': 'true',
      'level-name': 'world',
      'level-seed': meta.seed ?? '',
      'level-type': meta.worldType === 'flat' ? 'minecraft:flat' : meta.worldType === 'large_biomes' ? 'minecraft:large_biomes' : meta.worldType === 'amplified' ? 'minecraft:amplified' : 'minecraft:normal',
      'generator-settings': meta.worldType === 'flat' ? JSON.stringify({ layers: [{ block: 'minecraft:bedrock', height: 1 }, { block: 'minecraft:dirt', height: 2 }, { block: 'minecraft:grass_block', height: 1 }], biome: 'minecraft:plains' }) : '{}',
      'view-distance': String(meta.viewDistance ?? 8),
      'simulation-distance': String(meta.simulationDistance ?? 6),
      'spawn-protection': '0',
      'enable-command-block': meta.allowCommands ? 'true' : 'false',
      'enable-rcon': 'false',
      'enable-query': 'false',
      'white-list': 'false',
      'allow-flight': 'false',
      'allow-nether': 'true',
      'spawn-monsters': 'true',
      'spawn-animals': 'true',
      'spawn-npcs': 'true',
      'generate-structures': 'true',
      'force-gamemode': 'false',
      'sync-chunk-writes': 'false',
      'max-world-size': '29999984',
      'network-compression-threshold': '256'
    }
    const text = Object.entries(properties).map(([k, v]) => `${k}=${v}`).join('\n') + '\n'
    writeFileSync(path.join(meta.dir, 'server.properties'), text)
    const eula = eulaState()
    writeFileSync(path.join(meta.dir, 'eula.txt'), `# Generated by anhemdanlang official server companion\neula=${eula.accepted ? 'true' : 'false'}\n`)
    if (eula.accepted) {
      meta.eulaAcceptedAt = eula.acceptedAt
      const worlds = getWorlds()
      const idx = worlds.findIndex(w => w.id === meta.id)
      if (idx >= 0) {
        worlds[idx].eulaAcceptedAt = eula.acceptedAt
        saveWorlds(worlds)
      }
    }
  }

  const getFreePort = () => new Promise((resolve, reject) => {
    const server = createNetServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      server.close(() => resolve(port))
    })
  })

  const waitForPort = (port, timeoutMs = 30000) => new Promise((resolve, reject) => {
    const start = Date.now()
    const tryOnce = () => {
      const socket = createConnection({ host: '127.0.0.1', port })
      let settled = false
      const done = (ok) => {
        if (settled) return
        settled = true
        socket.destroy()
        if (ok) resolve()
        else if (Date.now() - start > timeoutMs) reject(new Error(`Timed out waiting for port ${port}`))
        else setTimeout(tryOnce, 200)
      }
      socket.once('connect', () => done(true))
      socket.once('error', () => done(false))
    }
    tryOnce()
  })

  const pushLog = (runtime, line) => {
    runtime.logs.push(line)
    if (runtime.logs.length > 4000) runtime.logs.splice(0, runtime.logs.length - 4000)
  }

  const startBridge = async (runtime, javaPort) => {
    const bridgePort = await getFreePort()
    const wss = new WebSocketServer({ host: '127.0.0.1', port: bridgePort })
    const sockets = new Set()
    runtime.bridgeSockets = sockets
    wss.on('connection', (ws) => {
      const tcp = createConnection({ host: '127.0.0.1', port: javaPort })
      sockets.add(ws)
      sockets.add(tcp)
      const cleanup = () => {
        sockets.delete(ws)
        sockets.delete(tcp)
        try { ws.close() } catch { }
        try { tcp.destroy() } catch { }
      }
      ws.on('message', (data) => {
        const buf = Buffer.isBuffer(data) ? data : Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data)
        if (!tcp.destroyed) tcp.write(buf)
      })
      tcp.on('data', (chunk) => {
        if (ws.readyState === ws.OPEN) ws.send(chunk, { binary: true })
      })
      ws.on('close', cleanup)
      ws.on('error', cleanup)
      tcp.on('close', cleanup)
      tcp.on('error', cleanup)
    })
    await new Promise((resolve, reject) => {
      wss.once('listening', resolve)
      wss.once('error', reject)
    })
    runtime.bridge = wss
    runtime.bridgePort = bridgePort
    runtime.wsUrl = `ws://127.0.0.1:${bridgePort}`
    return runtime.wsUrl
  }

  const startWorld = async (id, { onLog } = {}) => {
    const worlds = getWorlds()
    const world = worlds.find(w => w.id === id)
    if (!world) throw new Error(`World ${id} not found`)
    let runtime = runtimes.get(id)
    if (runtime?.process && runtime.process.exitCode === null) {
      if (!runtime.readyPromise) await runtime.readyPromise
      return { world, ...publicRuntime(runtime) }
    }
    const java = javaInfo()
    if (!java.found) throw new Error('Java runtime not found. Install Java 21+ (or set JAVA_HOME) to run the official server.')
    const jar = await ensureJar()
    if (!jar.valid) throw new Error('Official server jar is missing or invalid')
    if (!eulaState().accepted) throw new Error('Minecraft EULA has not been accepted yet')

    const javaPort = world.javaPort && await isPortFree(world.javaPort) ? world.javaPort : await getFreePort()
    world.javaPort = javaPort
    writeServerProperties(world)
    saveWorlds(worlds)

    const logPath = path.join(world.dir, 'logs', 'latest.log')
    mkdirSync(path.dirname(logPath), { recursive: true })
    const logStream = createWriteStream(logPath, { flags: 'a' })

    runtime = { logs: [], ready: false, exitCode: null, stopping: false }
    runtimes.set(id, runtime)
    const args = [`-Xms512M`, `-Xmx${world.memory || '2G'}`, '-jar', jarPath, 'nogui']
    log(`Starting official Minecraft ${TARGET_VERSION} for world "${world.name}" on 127.0.0.1:${javaPort} (${args.slice(0, 2).join(' ')})`)
    const child = spawn(java.command, args, { cwd: world.dir, stdio: ['pipe', 'pipe', 'pipe'] })
    runtime.process = child
    runtime.javaPort = javaPort
    runtime.startedAt = Date.now()
    runtime.readyPromise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (!runtime.ready) reject(new Error(`Official server did not finish starting within 120s. Last logs:\n${runtime.logs.slice(-20).join('\n')}`))
      }, 120000)
      const handleLine = (line) => {
        pushLog(runtime, line)
        logStream.write(line + '\n')
        onLog?.(line)
        if (!runtime.ready && /Done \([^)]*\)! For help, type "help"/.test(line)) {
          runtime.ready = true
          clearTimeout(timeout)
          resolve()
        }
        if (/You need to agree to the EULA/i.test(line)) {
          clearTimeout(timeout)
          reject(new Error('Official server refused to start: EULA is not accepted. Accept the Minecraft EULA in the companion first.'))
        }
      }
      let buf = ''
      const consume = (chunk) => {
        buf += chunk.toString('utf8')
        let idx
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).replace(/\r$/, '')
          buf = buf.slice(idx + 1)
          handleLine(line)
        }
      }
      child.stdout?.on('data', consume)
      child.stderr?.on('data', consume)
      child.once('error', (err) => {
        clearTimeout(timeout)
        reject(new Error(`Failed to start Java: ${err.message}`))
      })
      child.once('exit', (code) => {
        runtime.exitCode = code
        runtime.ready = false
        clearTimeout(timeout)
        if (!runtime.ready && code !== 0 && !runtime.stopping) {
          reject(new Error(`Official server exited before it was ready (code ${code}). Logs:\n${runtime.logs.slice(-20).join('\n')}`))
        }
        logStream.end()
        runtime.process = undefined
        runtime.ready = false
      })
    })
    try {
      await runtime.readyPromise
    } catch (err) {
      await stopWorld(id).catch(() => { })
      throw err
    }
    const wsUrl = await startBridge(runtime, javaPort)
    log(`Official server ready. WebSocket bridge: ${wsUrl}`)
    worlds.find(w => w.id === id).lastPlayedAt = new Date().toISOString()
    saveWorlds(worlds)
    return { world: worlds.find(w => w.id === id), ...publicRuntime(runtime) }
  }

  const isPortFree = (port) => new Promise((resolve) => {
    const server = createNetServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => {
      server.close(() => resolve(true))
    })
  })

  const publicRuntime = (runtime) => ({
    running: Boolean(runtime?.process && runtime.process.exitCode === null),
    ready: Boolean(runtime?.ready),
    wsUrl: runtime?.wsUrl,
    javaPort: runtime?.javaPort,
    bridgePort: runtime?.bridgePort,
    startedAt: runtime?.startedAt,
    exitCode: runtime?.exitCode,
    logs: runtime?.logs?.slice(-200) ?? []
  })

  const stopWorld = async (id, { timeoutMs = 15000 } = {}) => {
    const runtime = runtimes.get(id)
    if (!runtime) return { stopped: true, running: false }
    runtime.stopping = true
    if (runtime.process && runtime.process.exitCode === null) {
      try { runtime.process.stdin?.write('stop\n') } catch { }
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          try { runtime.process?.kill('SIGTERM') } catch { }
          setTimeout(() => { try { runtime.process?.kill('SIGKILL') } catch { } resolve() }, 3000)
        }, timeoutMs)
        runtime.process?.once('exit', () => { clearTimeout(timer); resolve() })
      })
    }
    if (runtime.bridge) {
      for (const socket of runtime.bridgeSockets ?? []) {
        try { socket.destroy() } catch { }
      }
      await new Promise((resolve) => runtime.bridge.close(() => resolve()))
    }
    runtime.process = undefined
    runtime.bridge = undefined
    runtime.ready = false
    runtime.wsUrl = undefined
    log(`Stopped official server for world ${id}`)
    return { stopped: true, running: false }
  }

  const stopAll = async () => {
    await Promise.all([...runtimes.keys()].map(id => stopWorld(id)))
  }

  const removeWorld = async (id) => {
    const worlds = getWorlds()
    const world = worlds.find(w => w.id === id)
    if (!world) throw new Error(`World ${id} not found`)
    await stopWorld(id)
    rmSync(world.dir, { recursive: true, force: true })
    saveWorlds(worlds.filter(w => w.id !== id))
    runtimes.delete(id)
    return { removed: true }
  }

  const sendCommand = (id, command) => {
    const runtime = runtimes.get(id)
    if (!runtime?.process || runtime.process.exitCode !== null) throw new Error('Server is not running')
    runtime.process.stdin?.write(String(command) + '\n')
    return { sent: true }
  }

  const getLogs = (id, lines = 200) => {
    const runtime = runtimes.get(id)
    if (runtime?.logs?.length) return runtime.logs.slice(-lines)
    const world = findWorld(id)
    if (!world) return []
    const logPath = path.join(world.dir, 'logs', 'latest.log')
    if (!existsSync(logPath)) return []
    const text = readFileSync(logPath, 'utf8')
    return text.split('\n').slice(-lines)
  }

  const status = () => {
    const java = javaInfo()
    const jar = getJarState()
    const eula = eulaState()
    const worlds = getWorlds().map(w => {
      const runtime = runtimes.get(w.id)
      return { ...w, ...publicRuntime(runtime) }
    })
    return {
      companion: true,
      version: TARGET_VERSION,
      dataDir,
      java,
      jar,
      eula,
      worlds
    }
  }

  return {
    dataDir,
    jarPath,
    getWorlds,
    findWorld,
    createWorld,
    removeWorld,
    startWorld,
    stopWorld,
    stopAll,
    sendCommand,
    getLogs,
    status,
    downloadJar,
    ensureJar,
    getJarState,
    eulaState,
    acceptEula,
    javaInfo,
    publicRuntime,
    runtimes
  }
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
}

const readBody = (req) => new Promise((resolve, reject) => {
  const chunks = []
  req.on('data', c => chunks.push(c))
  req.on('end', () => {
    if (!chunks.length) return resolve({})
    try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))) } catch (err) { reject(new Error('Invalid JSON body')) }
  })
  req.on('error', reject)
})

const sendJson = (res, statusCode, value) => {
  const body = JSON.stringify(value)
  res.writeHead(statusCode, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), ...corsHeaders })
  res.end(body)
}

export const startControlServer = async ({ port = 8090, dataDir = defaultDataDir(), serveDist = true } = {}) => {
  const manager = createOfficialManager({ dataDir })
  let downloadProgress = null
  let downloadPromise = null
  const startDownload = () => {
    if (downloadPromise) return downloadPromise
    downloadProgress = { running: true, received: 0, total: 0, error: null }
    downloadPromise = manager.downloadJar({
      onProgress: (p) => { downloadProgress = { ...downloadProgress, ...p, running: true, error: null } }
    }).then((meta) => {
      downloadProgress = { running: false, received: meta.size, total: meta.size, error: null, done: true }
      return meta
    }).catch((err) => {
      downloadProgress = { ...downloadProgress, running: false, error: err.message }
      throw err
    }).finally(() => { downloadPromise = null })
    return downloadPromise
  }

  const distDir = path.join(REPO_ROOT, 'dist')
  const app = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host ?? '127.0.0.1'}`)
      const pathname = url.pathname
      if (req.method === 'OPTIONS') {
        res.writeHead(204, corsHeaders)
        res.end()
        return
      }
      if (pathname === '/api/official/status' && req.method === 'GET') {
        return sendJson(res, 200, { ...manager.status(), download: downloadProgress })
      }
      if (pathname === '/api/official/download' && req.method === 'POST') {
        void startDownload().catch(() => { })
        return sendJson(res, 202, { started: true, download: downloadProgress })
      }
      if (pathname === '/api/official/eula' && req.method === 'GET') {
        return sendJson(res, 200, {
          ...manager.eulaState(),
          text: 'By accepting, you agree to the Minecraft End User License Agreement. Read it at https://aka.ms/MinecraftEULA. The companion will record your acceptance and write eula=true for official server worlds.',
          url: EULA_URL
        })
      }
      if (pathname === '/api/official/eula/accept' && req.method === 'POST') {
        const body = await readBody(req)
        if (!body.accept) return sendJson(res, 400, { error: 'accept must be true' })
        return sendJson(res, 200, manager.acceptEula({ acceptedBy: body.acceptedBy ?? 'player' }))
      }
      const worldMatch = /^\/api\/official\/worlds(?:\/([^/]+))?(?:\/(start|stop|command|op|logs|status))?$/.exec(pathname)
      if (worldMatch) {
        const [, id, action] = worldMatch
        if (!id && req.method === 'GET') return sendJson(res, 200, { worlds: manager.status().worlds })
        if (!id && req.method === 'POST') {
          const body = await readBody(req)
          if (!manager.eulaState().accepted) return sendJson(res, 400, { error: 'Minecraft EULA must be accepted before creating an official world' })
          const world = manager.createWorld(body)
          return sendJson(res, 201, { world })
        }
        if (id && !action && req.method === 'DELETE') {
          await manager.removeWorld(id)
          return sendJson(res, 200, { removed: true })
        }
        if (id && action === 'start' && req.method === 'POST') {
          if (!manager.eulaState().accepted) return sendJson(res, 400, { error: 'Minecraft EULA must be accepted first' })
          const result = await manager.startWorld(id)
          return sendJson(res, 200, result)
        }
        if (id && action === 'stop' && req.method === 'POST') {
          return sendJson(res, 200, await manager.stopWorld(id))
        }
        if (id && action === 'command' && req.method === 'POST') {
          const body = await readBody(req)
          return sendJson(res, 200, manager.sendCommand(id, body.command))
        }
        if (id && action === 'op' && req.method === 'POST') {
          const body = await readBody(req)
          if (!body.username) return sendJson(res, 400, { error: 'username required' })
          const world = manager.findWorld(id)
          if (!world) return sendJson(res, 404, { error: 'world not found' })
          if (!world.allowCommands) return sendJson(res, 200, { op: false, reason: 'cheats disabled for this world' })
          try {
            manager.sendCommand(id, `op ${body.username}`)
            return sendJson(res, 200, { op: true })
          } catch (err) {
            return sendJson(res, 400, { error: err.message })
          }
        }
        if (id && action === 'logs' && req.method === 'GET') {
          const lines = Number(url.searchParams.get('lines') ?? 200)
          return sendJson(res, 200, { logs: manager.getLogs(id, Number.isFinite(lines) ? lines : 200) })
        }
        if (id && action === 'status' && req.method === 'GET') {
          const world = manager.findWorld(id)
          if (!world) return sendJson(res, 404, { error: 'world not found' })
          return sendJson(res, 200, { world: { ...world, ...manager.publicRuntime(manager.runtimes.get(id)) } })
        }
      }
      if (serveDist && existsSync(distDir) && !pathname.startsWith('/api/')) {
        // static app server with COOP/COEP (SharedArrayBuffer) like server.js --prod
        const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '')
        let filePath = path.join(distDir, safePath === '/' ? 'index.html' : safePath)
        if (!filePath.startsWith(distDir) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
          filePath = path.join(distDir, 'index.html')
        }
        const ext = path.extname(filePath)
        const types = {
          '.html': 'text/html; charset=utf-8',
          '.js': 'text/javascript; charset=utf-8',
          '.mjs': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.json': 'application/json',
          '.wasm': 'application/wasm',
          '.png': 'image/png',
          '.svg': 'image/svg+xml',
          '.ico': 'image/x-icon',
          '.ogg': 'audio/ogg',
          '.mp3': 'audio/mpeg',
          '.zip': 'application/zip'
        }
        res.writeHead(200, {
          'Content-Type': types[ext] ?? 'application/octet-stream',
          'Cross-Origin-Opener-Policy': 'same-origin',
          'Cross-Origin-Embedder-Policy': 'require-corp'
        })
        createReadStream(filePath).pipe(res)
        return
      }
      res.writeHead(404, { 'Content-Type': 'text/plain', ...corsHeaders })
      res.end('Not found')
    } catch (err) {
      sendJson(res, 500, { error: err?.message ?? String(err) })
    }
  })

  await new Promise((resolve, reject) => {
    app.once('error', reject)
    app.listen(port, '127.0.0.1', resolve)
  })
  const actualPort = app.address().port
  return { app, manager, port: actualPort, url: `http://127.0.0.1:${actualPort}` }
}

const main = async () => {
  const args = parseArgs(process.argv.slice(2))
  const command = args._[0]
  const dataDir = args.data ? path.resolve(args.data) : defaultDataDir()
  if (!command || command === 'help' || args.help) {
    console.log(`Official Minecraft ${TARGET_VERSION} server companion

Commands:
  serve [--port 8090] [--data DIR]      Run the control panel + web app server (recommended)
  download [--data DIR]                 Download the official ${TARGET_VERSION} server jar (Mojang metadata + sha1 check)
  eula --accept [--data DIR]            Show the Minecraft EULA notice and record acceptance
  create --name NAME [options]          Create a world
  list                                  List worlds
  start <worldId>                       Start a world in the foreground and print its ws:// bridge URL
  stop <worldId>                        Stop a running world
  remove <worldId>                      Delete a world and its files

Options for create:
  --seed VALUE --gamemode survival|creative|adventure|spectator --difficulty peaceful|easy|normal|hard
  --hardcore --allow-commands --world-type normal|flat|large_biomes|amplified
  --memory 2G --view-distance 8 --simulation-distance 6`)
    return
  }
  const manager = createOfficialManager({ dataDir })
  if (command === 'serve') {
    const port = Number(args.port ?? process.env.OFFICIAL_COMPANION_PORT ?? 8090)
    const { url } = await startControlServer({ port, dataDir })
    console.log(`Official server companion listening on ${url}`)
    console.log(`Data folder: ${dataDir}`)
    const status = manager.status()
    if (!status.jar.valid) console.log('Official server jar not downloaded yet: click Download in the UI or run `node scripts/official-server.mjs download`.')
    if (!status.eula.accepted) console.log('Minecraft EULA not accepted yet: accept it in the UI or run `node scripts/official-server.mjs eula --accept`.')
    const shutdown = async () => {
      console.log('\nStopping official servers...')
      await manager.stopAll()
      process.exit(0)
    }
    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
    return
  }
  if (command === 'download') {
    await manager.downloadJar({ onProgress: ({ received, total }) => process.stdout.write(`\r${(received / 1024 / 1024).toFixed(1)} / ${(total / 1024 / 1024).toFixed(1)} MB`) })
    process.stdout.write('\n')
    return
  }
  if (command === 'eula') {
    console.log('Minecraft End User License Agreement: ' + EULA_URL)
    console.log('By accepting, you agree to the Minecraft EULA and record your acceptance for official server worlds.')
    if (args.accept) {
      manager.acceptEula({ acceptedBy: 'cli' })
      console.log('EULA accepted and recorded at ' + new Date().toISOString())
    } else {
      console.log('Re-run with --accept to record acceptance.')
    }
    return
  }
  if (command === 'create') {
    if (!manager.eulaState().accepted) throw new Error('Accept the Minecraft EULA first: node scripts/official-server.mjs eula --accept')
    const world = manager.createWorld({
      name: args.name,
      seed: args.seed,
      gamemode: args.gamemode,
      difficulty: args.difficulty,
      hardcore: Boolean(args.hardcore),
      allowCommands: Boolean(args['allow-commands']),
      worldType: args['world-type'],
      memory: args.memory,
      viewDistance: args['view-distance'],
      simulationDistance: args['simulation-distance']
    })
    console.log(`Created world ${world.id}: ${world.name} (${world.dir})`)
    return
  }
  if (command === 'list') {
    const worlds = manager.status().worlds
    if (!worlds.length) console.log('No official worlds yet.')
    for (const w of worlds) {
      console.log(`${w.id}\t${w.name}\t${w.gamemode}/${w.difficulty}${w.hardcore ? ' hardcore' : ''}\t${w.running ? 'RUNNING ' + (w.wsUrl ?? '') : 'stopped'}`)
    }
    return
  }
  if (command === 'start') {
    const id = args._[1]
    if (!id) throw new Error('World id required')
    const res = await manager.startWorld(id)
    console.log(`World "${res.world.name}" is running. Join from the app with WebSocket address: ${res.wsUrl}`)
    console.log('Press Ctrl+C to stop the server.')
    const shutdown = async () => {
      await manager.stopWorld(id)
      process.exit(0)
    }
    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
    return
  }
  if (command === 'stop') {
    const id = args._[1]
    if (!id) throw new Error('World id required')
    await manager.stopWorld(id)
    console.log('Stopped.')
    return
  }
  if (command === 'remove') {
    const id = args._[1]
    if (!id) throw new Error('World id required')
    await manager.removeWorld(id)
    console.log('Removed.')
    return
  }
  throw new Error(`Unknown command: ${command}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err?.message ?? err)
    process.exit(1)
  })
}
