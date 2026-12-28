import { useEffect, useRef, useState } from 'react'
import { proxy, useSnapshot } from 'valtio'
import { filesize } from 'filesize'
import { getAvailableServerPlugins } from '../clientMods'
import { showModal } from '../globalState'
import { loadExtraDatapack, removeExtraDatapack, worldgenPackState } from '../worldgen/datapack'
import Input from './Input'
import Screen from './Screen'
import Button from './Button'
import SelectGameVersion from './SelectGameVersion'
import styles from './createWorld.module.css'
import { InputOption, showInputsModal, showOptionsModal } from './SelectOption'
import { withInjectableUi } from './extendableSystem'
import { defaultWorldName, previewJavaSeed } from './worldCreation'

// const worldTypes = ['default', 'flat', 'largeBiomes', 'amplified', 'customized', 'buffet', 'debug_all_block_states']
const worldTypes = ['default', 'classic', 'flat', 'empty', 'nether', 'all_the_blocks']
const worldTypeLabels: Record<string, string> = { classic: 'classic (no big caves)' }
const gameModes = ['survival', 'creative', 'adventure', 'spectator']
const difficulties = ['peaceful', 'easy', 'normal', 'hard']

/** optional third-party worldgen datapack (.jar / .zip) chosen by the player; stored on this device only, layered on top of vanilla (see worldgen/datapack.ts) */
const DatapackField = () => {
  const { status, name, error } = useSnapshot(worldgenPackState)
  const input = useRef<HTMLInputElement>(null)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
      <input
        ref={input}
        type='file'
        accept='.jar,.zip'
        style={{ display: 'none' }}
        onChange={async e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) await loadExtraDatapack(file)
        }}
      />
      <div style={{ display: 'flex' }}>
        <Button onClick={() => input.current?.click()}>
          Additional worldgen datapack: {status === 'loaded' ? name : status === 'loading' ? '...' : 'none'}
        </Button>
        {status === 'loaded' && <Button onClick={() => { void removeExtraDatapack() }}>Remove</Button>}
      </div>
      {error && <div style={{ fontSize: 8, color: '#ff8a8a', maxWidth: 300, textAlign: 'center' }}>{error}</div>}
    </div>
  )
}

const SeedField = ({ seed }: { seed: string }) => {
  const preview = previewJavaSeed(seed)
  const looksLikeNumber = seed.length > 0 && /\d/.test(seed)
  const hashedButLooksNumeric = preview.kind === 'hashed' && looksLikeNumber
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
      <Input
        value={seed}
        onChange={({ target: { value } }) => {
          creatingWorldState.seed = value
        }}
        placeholder='Seed (empty = random)'
        spellCheck={false}
        validateInput={() => (hashedButLooksNumeric ? { outline: '1px solid #e6c84c' } : undefined)}
      />
      {/* what the typed seed becomes (Java Edition parse): a word, or a number out of range, is hashed */}
      {preview.kind !== 'empty' && (
        <div className='muted' style={{ fontSize: 8, textAlign: 'center', lineHeight: 1.3, maxWidth: 280 }}>
          {preview.kind === 'numeric' && <>Java seed <span style={{ color: '#c6ffc6' }}>{preview.value}</span></>}
          {preview.kind === 'hashed' && <>Hashed → <span style={{ color: hashedButLooksNumeric ? '#ffe08a' : '#c6ffc6' }}>{preview.value}</span>{hashedButLooksNumeric && <> ({preview.why})</>}</>}
        </div>
      )}
    </div>
  )
}

export const creatingWorldState = proxy({
  title: '',
  type: worldTypes[0],
  gameMode: 'survival',
  difficulty: 'normal',
  hardcore: false,
  allowCommands: false,
  version: '',
  seed: '',
  plugins: [] as string[]
})

const CreateWorldBase = ({ cancelClick, createClick, customizeClick, versions, defaultVersion, existingWorldNames }: {
  cancelClick: () => void
  createClick: () => void
  customizeClick: () => void
  versions: Array<{ version: any, label: any }>
  defaultVersion: string
  /** names of the worlds already saved (folder names), for the default name */
  existingWorldNames?: () => Promise<string[]>
}) => {
  const [quota, setQuota] = useState('')
  const [moreOptions, setMoreOptions] = useState(false)

  const { title, type, version, gameMode, difficulty, hardcore, allowCommands, plugins, seed } = useSnapshot(creatingWorldState)
  useEffect(() => {
    creatingWorldState.version = defaultVersion
    // The default should match a normal new Minecraft world. An earlier visit's mode is not carried into a new world.
    creatingWorldState.gameMode = 'survival'
    creatingWorldState.difficulty = 'normal'
    creatingWorldState.hardcore = false
    creatingWorldState.allowCommands = false
    creatingWorldState.type = worldTypes[0]
    creatingWorldState.seed = ''
    creatingWorldState.title = defaultWorldName([])
    void existingWorldNames?.().then(names => {
      // only while the player has not typed a name yet
      if (creatingWorldState.title === defaultWorldName([])) creatingWorldState.title = defaultWorldName(names)
    }).catch(() => {})
    void navigator.storage?.estimate?.().then(({ quota, usage }) => {
      setQuota(`Storage usage: ${usage === undefined ? '?' : filesize(usage)} / ${quota ? filesize(quota) : '?'}`)
    })
  }, [])

  return <Screen title="Create New World" backdrop="dirt" contentStyle={{ width: 320 }}>
    <form
      className={styles.form} onSubmit={(e) => {
        e.preventDefault()
        createClick()
      }}
    >
      <label className={styles.fieldLabel}>World Name</label>
      <Input
        autoFocus
        value={title}
        onChange={({ target: { value } }) => {
          creatingWorldState.title = value
        }}
        placeholder='World name'
      />
      <button type='submit' style={{ visibility: 'hidden' }} />
      <label className={styles.fieldLabel}>World Seed</label>
      <SeedField seed={seed} />
      <Button onClick={() => setMoreOptions(open => !open)}>{moreOptions ? 'Fewer options' : 'More World Options...'}</Button>
    </form>
    {moreOptions && (
      <div className={styles.options}>
        <div className={styles.optionRow}>
          <span className={styles.optionLabel}>Version</span>
          <SelectGameVersion
            versions={versions.map((obj) => { return { value: obj.version, label: obj.label } })}
            selected={{ value: version || defaultVersion, label: version || defaultVersion }}
            onChange={(value) => {
              creatingWorldState.version = value ?? defaultVersion
            }}
            containerStyle={{ width: '120px' }}
          />
        </div>
        <div className={styles.optionRow}>
          <Button
            onClick={() => {
              const index = gameModes.indexOf(gameMode)
              const next = gameModes[index === gameModes.length - 1 ? 0 : index + 1]
              creatingWorldState.gameMode = next
              if (next !== 'survival') creatingWorldState.hardcore = false
            }}
          >
            Game Mode: {gameMode}
          </Button>
          <Button
            disabled={hardcore}
            onClick={() => {
              const index = difficulties.indexOf(difficulty)
              creatingWorldState.difficulty = difficulties[index === difficulties.length - 1 ? 0 : index + 1]
            }}
          >
            Difficulty: {hardcore ? 'hard (locked)' : difficulty}
          </Button>
          <Button disabled>
            Save Type: Java
          </Button>
        </div>
        <div className={styles.optionRow}>
          <Button
            onClick={() => {
              creatingWorldState.hardcore = !hardcore
              if (!hardcore) {
                creatingWorldState.gameMode = 'survival'
                creatingWorldState.difficulty = 'hard'
              }
            }}
          >
            Hardcore: {hardcore ? 'ON' : 'OFF'}
          </Button>
          <Button
            onClick={() => { creatingWorldState.allowCommands = !allowCommands }}
          >
            Allow Cheats: {allowCommands ? 'ON' : 'OFF'}
          </Button>
        </div>
        {type === 'default' && <DatapackField />}
      </div>
    )}
    <div style={{ display: 'flex' }}>
      <Button onClick={() => {
        const index = worldTypes.indexOf(type)
        creatingWorldState.type = worldTypes[index === worldTypes.length - 1 ? 0 : index + 1]
      }}
      >World Type: {worldTypeLabels[type] ?? type}
      </Button>
      {/* <Button onClick={() => customizeClick()} disabled>
        Customize
      </Button> */}
      <Button onClick={async () => {
        const availableServerPlugins = await getAvailableServerPlugins()
        const availableModNames = availableServerPlugins.map(mod => mod.name)
        const choices: Record<string, InputOption> = Object.fromEntries(availableServerPlugins.map(mod => [mod.name, {
          type: 'checkbox' as const,
          defaultValue: creatingWorldState.plugins.includes(mod.name),
          label: mod.name
        }]))
        choices.installMore = {
          type: 'button' as const,
          onButtonClick () {
            showModal({ reactType: 'mods' })
          }
        }
        const choice = await showInputsModal('Select server plugins from mods to install:', choices)
        if (!choice) return
        creatingWorldState.plugins = availableModNames.filter(modName => choice[modName])
      }}
      >Use Mods ({plugins.length})
      </Button>
    </div>
    {/* the slim single file ships a stripped worldgen pack (see SLIM_STRUCTURES in rsbuild.config.ts) and a small sound set */}
    {process.env.SLIM_BUILD === 'true' && (
      <div style={{ fontSize: 8, color: '#e6c84c', textAlign: 'center', lineHeight: 1.3, maxWidth: 300 }}>
        Slim build: it has limited sounds set and only some structures (villages: plains and desert only)
      </div>
    )}
    <div style={{ display: 'flex' }}>
      <Button onClick={() => {
        cancelClick()
      }}
      >Cancel
      </Button>
      <Button disabled={!title.trim()} onClick={createClick}>
        Create New World
      </Button>
    </div>
    <div className='muted' style={{ fontSize: 8 }}>Note: save important worlds in folders on your hard drive!</div>
    <div className='muted' style={{ fontSize: 8 }}>{quota}</div>
  </Screen>
}

export const WorldCustomize = ({ backClick }) => {
  const { type } = useSnapshot(creatingWorldState)

  return <Screen title='Customize world' backdrop='dirt'>
    <div className={styles.world_layers_container}>
      <div className="world_layer" />
    </div>
    <Button onClick={backClick}>Back</Button>
  </Screen>
}

export default withInjectableUi(CreateWorldBase, 'createWorld')
