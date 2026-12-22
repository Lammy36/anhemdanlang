import { loadOrPlaySound } from '../basicSounds'
import { options } from '../optionsStorage'

class MusicSystem {
  private currentMusic: string | null = null
  private stopCurrent: (() => void) | undefined

  async playMusic (url: string, musicVolume = 1) {
    if (!options.enableMusic || this.currentMusic || options.musicVolume === 0) return

    try {
      const handle = await loadOrPlaySound(url, musicVolume, 5000, undefined, true)

      if (!handle) return

      this.currentMusic = url
      this.stopCurrent = handle.stop

      handle.onEnded(() => {
        if (this.stopCurrent !== handle.stop) return
        this.currentMusic = null
        this.stopCurrent = undefined
      })
    } catch (err) {
      console.warn('Failed to play music:', err)
      this.currentMusic = null
      this.stopCurrent = undefined
    }
  }

  /** Stops the playing track (not just forgets it): used when the title screen music must end on joining a world. */
  stopMusic () {
    if (!this.currentMusic) return
    this.currentMusic = null
    const stop = this.stopCurrent
    this.stopCurrent = undefined
    stop?.()
  }
}

export const musicSystem = new MusicSystem()
