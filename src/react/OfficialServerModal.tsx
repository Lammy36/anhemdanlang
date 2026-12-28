import { useEffect, useRef, useState } from 'react'
import { hideCurrentModal } from '../globalState'
import { getCurrentUsername } from './ServersList'
import Button from './Button'
import Input from './Input'
import Screen from './Screen'
import { useIsModalActive } from './utilsApp'
import { ConnectOptions } from '../connect'
import missingWorldPreview from 'mc-assets/dist/other-textures/latest/gui/presets/isles.png'
import styles from './singleplayer.module.css'

type OfficialWorld = {
  id: string
  name: string
  gamemode: string
  difficulty: string
  hardcore: boolean
  allowCommands: boolean
  seed: string
  worldType: string
  memory: string
  viewDistance: number
  simulationDistance: number
  running?: boolean
  ready?: boolean
  wsUrl?: string
  javaPort?: number
  lastPlayedAt?: string | null
  createdAt?: string
  dir?: string
  logs?: string[]
}

type DownloadProgress = {
  running?: boolean
  done?: boolean
  received?: number
  total?: number
  error?: string | null
}

type OfficialStatus = {
  companion: boolean
  version: string
  dataDir: string
  java: { found: boolean, version?: string }
  jar: { exists: boolean, valid: boolean, size?: number }
  eula: { accepted: boolean, acceptedAt?: string, url: string }
  worlds: OfficialWorld[]
  download?: DownloadProgress | null
}

type View = 'list' | 'create' | 'eula' | 'logs'

const COMPANION_STORAGE_KEY = 'officialCompanionUrl'
const DEFAULT_COMPANION_URL = 'http://127.0.0.1:8090'

const companionCandidates = () => {
  const candidates: string[] = []
  try {
    const stored = localStorage.getItem(COMPANION_STORAGE_KEY)
    if (stored) candidates.push(stored.replace(/\/$/, ''))
  } catch { }
  if (location.protocol.startsWith('http')) candidates.push(location.origin)
  candidates.push(DEFAULT_COMPANION_URL)
  return [...new Set(candidates)]
}

const fetchJson = async (url: string, init?: RequestInit, timeoutMs = 5000) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { ...init, signal: controller.signal })
    const text = await res.text()
    let data: any
    try {
      data = JSON.parse(text)
    } catch {
      throw new Error(`Unexpected response from ${url}: ${text.slice(0, 80)}`)
    }
    if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`)
    return data
  } finally {
    clearTimeout(timeout)
  }
}

const formatRelative = (date?: string | null) => {
  if (!date) return 'Never played'
  const diff = Date.now() - new Date(date).getTime()
  if (diff < 60000) return 'just now'
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

const formatMb = (bytes?: number) => `${((bytes ?? 0) / 1024 / 1024).toFixed(1)} MB`

const CycleButton = ({ label, value, onClick }: { label: string, value: string, onClick: () => void }) => (
  <Button onClick={onClick} style={{ width: 195 }}>
    {label}: {value}
  </Button>
)

const OfficialServerModal = () => {
  const active = useIsModalActive('official-server')
  const [companionUrl, setCompanionUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<OfficialStatus | null>(null)
  const [connectionError, setConnectionError] = useState('')
  const [view, setView] = useState<View>('list')
  const [selectedId, setSelectedId] = useState<string>('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [logs, setLogs] = useState<string[]>([])
  const logsRef = useRef<HTMLPreElement>(null)
  const [form, setForm] = useState({
    name: '',
    seed: '',
    gamemode: 'survival',
    difficulty: 'normal',
    hardcore: false,
    allowCommands: false,
    worldType: 'normal',
    memory: '2G',
    viewDistance: 8,
    simulationDistance: 6
  })
  const [showAdvanced, setShowAdvanced] = useState(false)

  const world = status?.worlds.find(w => w.id === selectedId)

  const refresh = async (base = companionUrl) => {
    if (!base) return
    try {
      const newStatus = await fetchJson(`${base}/api/official/status`, undefined, 4000) as OfficialStatus
      if (!newStatus?.companion) throw new Error('Not an official server companion')
      setCompanionUrl(base)
      setStatus(newStatus)
      setConnectionError('')
      setSelectedId(old => old && newStatus.worlds.some(w => w.id === old) ? old : (newStatus.worlds[0]?.id ?? ''))
    } catch (err: any) {
      setConnectionError(err?.name === 'AbortError' ? 'Companion did not respond' : (err?.message ?? String(err)))
    }
  }

  const detectCompanion = async () => {
    for (const base of companionCandidates()) {
      try {
        const data = await fetchJson(`${base}/api/official/status`, undefined, 1500) as OfficialStatus
        if (data?.companion) {
          setCompanionUrl(base)
          setStatus(data)
          setConnectionError('')
          setSelectedId(old => old && data.worlds.some(w => w.id === old) ? old : (data.worlds[0]?.id ?? ''))
          return
        }
      } catch { }
    }
    setCompanionUrl(null)
    setStatus(null)
    setConnectionError('')
  }

  useEffect(() => {
    if (!active) return
    setError('')
    setBusy('')
    setView('list')
    void detectCompanion()
  }, [active])

  useEffect(() => {
    if (!active || !companionUrl) return
    const interval = setInterval(() => { void refresh(companionUrl) }, 1500)
    return () => clearInterval(interval)
  }, [active, companionUrl])

  useEffect(() => {
    if (!active || view !== 'logs' || !companionUrl || !selectedId) return
    let cancelled = false
    const load = async () => {
      try {
        const data = await fetchJson(`${companionUrl}/api/official/worlds/${selectedId}/logs?lines=200`, undefined, 3000)
        if (!cancelled) setLogs(data.logs ?? [])
      } catch { }
    }
    void load()
    const interval = setInterval(() => { void load() }, 1500)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [active, view, companionUrl, selectedId])

  useEffect(() => {
    if (logsRef.current) logsRef.current.scrollTop = logsRef.current.scrollHeight
  }, [logs])

  if (!active) return null

  const api = async (path: string, init?: RequestInit) => {
    if (!companionUrl) throw new Error('Official server companion is not connected')
    return fetchJson(`${companionUrl}${path}`, init, 130000)
  }

  const startDownload = async () => {
    if (!companionUrl) return
    setError('')
    try {
      await api('/api/official/download', { method: 'POST' })
      await refresh(companionUrl)
    } catch (err: any) {
      setError(err?.message ?? String(err))
    }
  }

  const acceptEula = async () => {
    setBusy('Recording EULA acceptance...')
    setError('')
    try {
      await api('/api/official/eula/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accept: true, acceptedBy: getCurrentUsername() ?? 'player' })
      })
      await refresh(companionUrl)
      setView('list')
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setBusy('')
    }
  }

  const createWorld = async () => {
    if (!form.name.trim()) {
      setError('World name is required')
      return
    }
    setBusy('Creating world...')
    setError('')
    try {
      const data = await api('/api/official/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      await refresh(companionUrl)
      setSelectedId(data.world.id)
      setView('list')
      setForm(old => ({ ...old, name: '', seed: '' }))
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setBusy('')
    }
  }

  const playWorld = async (target: OfficialWorld) => {
    setBusy(`Starting official Minecraft 1.21.4 server for "${target.name}"...`)
    setError('')
    try {
      let wsUrl = target.running && target.ready ? target.wsUrl : undefined
      if (!wsUrl) {
        const started = await api(`/api/official/worlds/${target.id}/start`, { method: 'POST' })
        wsUrl = started.wsUrl
      }
      if (!wsUrl) throw new Error('Companion did not return a WebSocket address')
      const username = getCurrentUsername() || 'Player'
      if (target.allowCommands) {
        try {
          await api(`/api/official/worlds/${target.id}/op`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
          })
        } catch (err) {
          console.warn('Failed to op player on official server', err)
        }
      }
      const options: ConnectOptions = {
        server: wsUrl,
        username,
        botVersion: '1.21.4'
      }
      hideCurrentModal()
      dispatchEvent(new CustomEvent('connect', { detail: options }))
    } catch (err: any) {
      const message = err?.message ?? String(err)
      setError(message)
      if (/EULA/i.test(message)) setView('eula')
    } finally {
      setBusy('')
    }
  }

  const stopWorld = async (target: OfficialWorld) => {
    setBusy(`Stopping "${target.name}"...`)
    setError('')
    try {
      await api(`/api/official/worlds/${target.id}/stop`, { method: 'POST' })
      await refresh(companionUrl)
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setBusy('')
    }
  }

  const deleteWorld = async (target: OfficialWorld) => {
    if (!confirm(`Delete official world "${target.name}" and all its files? This cannot be undone.`)) return
    setBusy(`Deleting "${target.name}"...`)
    setError('')
    try {
      await api(`/api/official/worlds/${target.id}`, { method: 'DELETE' })
      await refresh(companionUrl)
    } catch (err: any) {
      setError(err?.message ?? String(err))
    } finally {
      setBusy('')
    }
  }

  if (view === 'eula') {
    return <Screen title='Minecraft EULA' backdrop='dirt' contentStyle={{ width: 360 }}>
      <div style={{ fontSize: 10, lineHeight: 1.5, textAlign: 'center', marginBottom: 8 }}>
        Official Minecraft 1.21.4 worlds run the real Mojang server. Before starting one, you must agree to the Minecraft End User License Agreement.
      </div>
      <div style={{ fontSize: 9, lineHeight: 1.5, textAlign: 'center', marginBottom: 8 }}>
        By clicking "I Agree", you confirm that you have read and accept the Minecraft EULA and allow this companion to record that acceptance on this computer.
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
        <Button onClick={() => window.open('https://aka.ms/MinecraftEULA', '_blank')}>Open Minecraft EULA</Button>
      </div>
      {error && <div style={{ color: '#ff8a8a', fontSize: 9, textAlign: 'center', marginBottom: 6 }}>{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
        <Button disabled={!!busy} onClick={() => { setError(''); setView('list') }}>Back</Button>
        <Button disabled={!!busy} onClick={() => { void acceptEula() }}>I Agree</Button>
      </div>
      {busy && <div style={{ fontSize: 9, textAlign: 'center', marginTop: 6 }}>{busy}</div>}
    </Screen>
  }

  if (view === 'logs') {
    return <Screen title={`Logs: ${world?.name ?? selectedId}`} backdrop='dirt' contentStyle={{ width: 560 }}>
      <pre ref={logsRef} style={{
        width: '100%',
        height: 260,
        overflow: 'auto',
        background: 'rgba(0,0,0,0.55)',
        border: '1px solid #555',
        padding: 6,
        fontSize: 8,
        lineHeight: 1.35,
        whiteSpace: 'pre-wrap',
        margin: 0
      }}>{logs.length ? logs.join('\n') : 'No logs yet.'}</pre>
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6 }}>
        <Button onClick={() => setView('list')}>Back</Button>
      </div>
    </Screen>
  }

  if (view === 'create') {
    const cycle = (key: keyof typeof form, values: string[]) => {
      const current = String(form[key])
      const next = values[(values.indexOf(current) + 1) % values.length]
      setForm(old => ({ ...old, [key]: next }))
    }
    return <Screen title='Create Official 1.21.4 World' backdrop='dirt' contentStyle={{ width: 420 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'center' }}>
        <label style={{ fontSize: 9, alignSelf: 'flex-start' }}>World Name</label>
        <Input autoFocus value={form.name} onChange={({ target: { value } }) => setForm(old => ({ ...old, name: value }))} placeholder='New World' />
        <label style={{ fontSize: 9, alignSelf: 'flex-start' }}>World Seed</label>
        <Input value={form.seed} onChange={({ target: { value } }) => setForm(old => ({ ...old, seed: value }))} placeholder='Seed (empty = random)' spellCheck={false} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
          <CycleButton label='Game Mode' value={form.gamemode} onClick={() => cycle('gamemode', ['survival', 'creative', 'adventure', 'spectator'])} />
          <CycleButton label='Difficulty' value={form.difficulty} onClick={() => cycle('difficulty', ['peaceful', 'easy', 'normal', 'hard'])} />
          <CycleButton label='World Type' value={form.worldType} onClick={() => cycle('worldType', ['normal', 'flat', 'large_biomes', 'amplified'])} />
          <CycleButton label='Hardcore' value={form.hardcore ? 'ON' : 'OFF'} onClick={() => setForm(old => ({ ...old, hardcore: !old.hardcore }))} />
          <CycleButton label='Allow Cheats' value={form.allowCommands ? 'ON' : 'OFF'} onClick={() => setForm(old => ({ ...old, allowCommands: !old.allowCommands }))} />
        </div>
        <Button onClick={() => setShowAdvanced(old => !old)}>{showAdvanced ? 'Fewer Options' : 'More Options...'}</Button>
        {showAdvanced && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}>
          <CycleButton label='Memory' value={form.memory} onClick={() => cycle('memory', ['1G', '2G', '4G', '8G'])} />
          <CycleButton label='View Distance' value={String(form.viewDistance)} onClick={() => setForm(old => ({ ...old, viewDistance: [4, 6, 8, 10, 12, 16][([4, 6, 8, 10, 12, 16].indexOf(old.viewDistance) + 1) % 6] }))} />
          <CycleButton label='Simulation Distance' value={String(form.simulationDistance)} onClick={() => setForm(old => ({ ...old, simulationDistance: [4, 6, 8, 10, 12][([4, 6, 8, 10, 12].indexOf(old.simulationDistance) + 1) % 5] }))} />
        </div>}
        <div style={{ fontSize: 8, color: '#bcbcbc', textAlign: 'center', maxWidth: 360 }}>
          Official servers run offline-mode on 127.0.0.1 for local browser play. Files are saved in the companion data folder.
        </div>
        {error && <div style={{ color: '#ff8a8a', fontSize: 9, textAlign: 'center' }}>{error}</div>}
        {busy && <div style={{ fontSize: 9 }}>{busy}</div>}
        <div style={{ display: 'flex', gap: 4 }}>
          <Button disabled={!!busy} onClick={() => { setError(''); setView('list') }}>Cancel</Button>
          <Button disabled={!!busy || !form.name.trim()} onClick={() => { void createWorld() }}>Create World</Button>
        </div>
      </div>
    </Screen>
  }

  if (!companionUrl || !status) {
    return <Screen title='Official Minecraft 1.21.4' backdrop='dirt' contentStyle={{ width: 420 }}>
      <div style={{ fontSize: 10, lineHeight: 1.5, textAlign: 'center', marginBottom: 8 }}>
        The exact path runs the real Mojang Minecraft 1.21.4 server on your computer and bridges it to the browser.
      </div>
      <div style={{ fontSize: 9, lineHeight: 1.5, background: 'rgba(0,0,0,0.35)', padding: 8, marginBottom: 8 }}>
        Start the companion in a terminal:<br />
        <code style={{ color: '#c6ffc6' }}>node scripts/official-server.mjs serve</code><br />
        Then reopen this screen. The companion also serves the whole app at http://127.0.0.1:8090.
      </div>
      <div style={{ fontSize: 9, lineHeight: 1.5, textAlign: 'center', marginBottom: 8 }}>
        Already running an official 1.21.4 server (or a bridge) elsewhere? Join it from <b>Multiplayer</b> using its address, e.g. <code>ws://host:port</code> or <code>host:25565</code>.
      </div>
      {connectionError && <div style={{ color: '#ff8a8a', fontSize: 9, textAlign: 'center', marginBottom: 6 }}>{connectionError}</div>}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 4 }}>
        <Button onClick={() => { void detectCompanion() }}>Retry</Button>
        <Button onClick={() => hideCurrentModal()}>Cancel</Button>
      </div>
    </Screen>
  }

  const eulaAccepted = status.eula.accepted
  const jarReady = status.jar.valid
  const download = status.download
  const busyOrDownloading = !!busy || !!download?.running

  return <Screen title='Official Minecraft 1.21.4' backdrop='dirt' contentStyle={{ width: 430 }}>
    <div style={{ fontSize: 9, textAlign: 'center', marginBottom: 4 }}>
      Real Mojang 1.21.4 server · exact vanilla rules
    </div>
    <div style={{ fontSize: 8, color: '#bcbcbc', display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
      <span>Java: {status.java.found ? status.java.version : 'NOT FOUND'}</span>
      <span>Server jar: {jarReady ? 'verified' : download?.running ? `downloading ${formatMb(download.received)} / ${formatMb(download.total)}` : 'not installed'}</span>
      <span>EULA: {eulaAccepted ? 'accepted' : 'not accepted'}</span>
    </div>
    {!status.java.found && <div style={{ color: '#ff8a8a', fontSize: 9, textAlign: 'center', marginBottom: 4 }}>
      Java 21+ is required. Install Java or set JAVA_HOME, then restart the companion.
    </div>}
    {!eulaAccepted && <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginBottom: 4 }}>
      <Button onClick={() => { setError(''); setView('eula') }}>Review &amp; Accept Minecraft EULA</Button>
    </div>}
    {!jarReady && <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginBottom: 4 }}>
      <Button disabled={!!download?.running} onClick={() => { void startDownload() }}>
        {download?.running ? `Downloading official server... ${formatMb(download.received)} / ${formatMb(download.total)}` : 'Download Official 1.21.4 Server'}
      </Button>
    </div>}
    {download?.error && <div style={{ color: '#ff8a8a', fontSize: 9, textAlign: 'center', marginBottom: 4 }}>Download failed: {download.error}</div>}

    <div style={{ fontSize: 9, marginBottom: 2 }}>Official worlds</div>
    <div style={{ maxHeight: 190, overflow: 'auto', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      {status.worlds.length === 0 && <div style={{ fontSize: 9, color: '#bcbcbc', padding: 12, textAlign: 'center' }}>
        No official worlds yet. Create one to play exact Minecraft 1.21.4.
      </div>}
      {status.worlds.map(w => (
        <div
          key={w.id}
          className={`${styles.world_root} ${selectedId === w.id ? styles.world_focused : ''}`}
          tabIndex={0}
          onClick={() => setSelectedId(w.id)}
          onDoubleClick={() => { if (!busyOrDownloading && eulaAccepted && jarReady) void playWorld(w) }}
          onKeyDown={(e) => {
            if (e.code === 'Enter') { void playWorld(w) }
          }}
        >
          <img className={`${styles.world_image} ${styles.image_missing}`} src={missingWorldPreview} alt='' />
          <div className={styles.world_info}>
            <div className={styles.world_title}>
              <div>{w.name}</div>
              <div className={styles.world_title_right} style={{ color: w.running ? '#7cff7c' : undefined }}>
                {w.running ? 'Running' : 'Stopped'}
              </div>
            </div>
            <div className={styles.world_info_description_line}>
              {w.gamemode}/{w.difficulty}{w.hardcore ? ' hardcore' : ''}{w.allowCommands ? ' cheats' : ''} · {w.worldType}
            </div>
            <div className={styles.world_info_description_line}>
              Seed: {w.seed || 'random'} · {formatRelative(w.lastPlayedAt)}
            </div>
          </div>
        </div>
      ))}
    </div>

    {error && <div style={{ color: '#ff8a8a', fontSize: 9, textAlign: 'center', marginTop: 4 }}>{error}</div>}
    {busy && <div style={{ fontSize: 9, textAlign: 'center', marginTop: 4 }}>{busy}</div>}

    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4, marginTop: 6 }}>
      <Button style={{ width: 195 }} disabled={!world || !!busy || !eulaAccepted || !jarReady} onClick={() => world && void playWorld(world)}>
        Play Selected World
      </Button>
      <Button style={{ width: 195 }} disabled={!!busy || !eulaAccepted} onClick={() => { setError(''); setForm(old => ({ ...old, name: `New World ${status.worlds.length + 1}` })); setView('create') }}>
        Create New World
      </Button>
    </div>
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4, marginTop: 4 }}>
      <Button style={{ width: 125 }} disabled={!world || !!busy || !world.running} onClick={() => world && void stopWorld(world)}>Stop Server</Button>
      <Button style={{ width: 125 }} disabled={!world || !companionUrl} onClick={() => { setLogs(world?.logs ?? []); setView('logs') }}>View Logs</Button>
      <Button style={{ width: 125 }} disabled={!world || !!busy} onClick={() => world && void deleteWorld(world)}>Delete World</Button>
    </div>
    <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 4 }}>
      <Button style={{ width: 195 }} onClick={() => hideCurrentModal()}>Cancel</Button>
      <Button style={{ width: 195 }} onClick={() => {
        const entered = prompt('Companion URL', companionUrl ?? DEFAULT_COMPANION_URL)
        if (entered) {
          try { localStorage.setItem(COMPANION_STORAGE_KEY, entered.replace(/\/$/, '')) } catch { }
          void refresh(entered.replace(/\/$/, ''))
        }
      }}>Companion Settings</Button>
    </div>
    <div style={{ fontSize: 8, color: '#bcbcbc', textAlign: 'center', marginTop: 4 }}>
      Data folder: {status.dataDir}
    </div>
  </Screen>
}

export default OfficialServerModal
