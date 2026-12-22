import { subscribeKey } from 'valtio/utils'
import { MENU_BACKGROUND_MC_VERSION } from 'minecraft-renderer/src'
import { activeModalStack, miscUiState } from '../globalState'
import { createSoundMap } from './soundsMap'
import { musicSystem } from './musicSystem'

/**
 * Vanilla plays `music.menu` on the title screen (the same track continues through the menu screens).
 * The sound map is loaded lazily in the background, so the menu does not wait for it.
 */
let menuSoundMap: ReturnType<typeof createSoundMap> | undefined
let started = false

const canPlayMenuMusic = () => !miscUiState.gameLoaded && !activeModalStack.some(m => m.reactType === 'app-status')

const tryStartMenuMusic = async () => {
  if (!canPlayMenuMusic()) return
  menuSoundMap ??= createSoundMap(MENU_BACKGROUND_MC_VERSION) ?? undefined
  const soundData = await menuSoundMap?.getSoundUrl('music.menu')
  if (!soundData || !canPlayMenuMusic()) return
  await musicSystem.playMusic(soundData.url, soundData.volume)
}

export const startMenuMusic = () => {
  if (started) return
  started = true
  void import('./botSoundSystem').then(async ({ downloadSoundsIfNeeded }) => {
    await downloadSoundsIfNeeded()
    await tryStartMenuMusic()
  })
  subscribeKey(miscUiState, 'gameLoaded', (loaded) => {
    if (loaded) {
      musicSystem.stopMusic()
    } else {
      // back on the title screen: the vanilla track starts again after a short pause
      setTimeout(() => void tryStartMenuMusic(), 5000)
    }
  })
}
