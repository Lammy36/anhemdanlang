import { proxy, useSnapshot } from 'valtio'
import { subscribeKey } from 'valtio/utils'
import { options, watchValue } from './optionsStorage'
import { resolveGuiScale } from './core/guiScale'

export { calculateGuiScale, resolveGuiScale } from './core/guiScale'

export const currentScaling = proxy({
  scale: 1,
})
window.currentScaling = currentScaling

const setScale = () => {
  const { innerWidth, innerHeight } = window
  // 0 = Auto (vanilla default), 1..4 = fixed scale; the screen never gets less than 320×240 GUI pixels
  currentScaling.scale = resolveGuiScale(options.guiScale, innerWidth, innerHeight)
}


setScale()
subscribeKey(options, 'guiScale', setScale)
watchValue(currentScaling, (c) => {
  document.documentElement.style.setProperty('--guiScale', String(c.scale))
  document.documentElement.style.setProperty('--scale', String(c.scale))
})
window.addEventListener('resize', setScale)

export const useAppScale = () => {
  return useSnapshot(currentScaling).scale
}
