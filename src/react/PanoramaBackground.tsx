import { useEffect, useRef, useState } from 'react'
import panorama0 from '../../assets/background/panorama_0.webp'
import panorama1 from '../../assets/background/panorama_1.webp'
import panorama2 from '../../assets/background/panorama_2.webp'
import panorama3 from '../../assets/background/panorama_3.webp'
import panorama4 from '../../assets/background/panorama_4.webp'
import panorama5 from '../../assets/background/panorama_5.webp'
import { isChristmasPanorama } from '../core/panorama'
import styles from './panorama.module.css'

const defaultPanorama = [panorama0, panorama1, panorama2, panorama3, panorama4, panorama5]

/** vanilla camera FOV is 85°: depth = (height / 2) / tan(42.5°) */
const FOV_DEPTH_FACTOR = 1 / (2 * Math.tan(42.5 * Math.PI / 180))

/** Vanilla main-menu panorama: the six cubemap faces from `assets/background`, slowly rotating. */
export default () => {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [images, setImages] = useState(defaultPanorama)

  useEffect(() => {
    if (!isChristmasPanorama()) return
    let cancelled = false
    // the christmas set is a separate chunk: only loaded in December
    import('./panoramaChristmas').then(({ christmasPanorama }) => {
      if (!cancelled) setImages(christmasPanorama)
    }, err => {
      console.warn('Failed to load christmas panorama', err)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // the component lives in #ui-root (scaled by --guiScale): measure the height in GUI pixels
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const updateDepth = () => {
      const height = viewport.clientHeight
      if (!height) return
      viewport.style.setProperty('--panorama-depth', `${Math.round(height * FOV_DEPTH_FACTOR)}px`)
    }
    updateDepth()
    const observer = new ResizeObserver(updateDepth)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [])

  // faces in order: front, right, back, left, top, bottom
  const faceClassNames = [styles.front, styles.right, styles.back, styles.left, styles.top, styles.bottom]
  // vanilla cubemap: panorama_0 front, panorama_1 left, panorama_2 back, panorama_3 right, panorama_4 top, panorama_5 bottom
  const faceImageIndexes = [0, 3, 2, 1, 4, 5]
  return <div className={styles.viewport} ref={viewportRef} aria-hidden>
    <div className={styles.camera}>
      <div className={styles.cube}>
        {faceClassNames.map((faceClassName, i) => <div
          key={i}
          className={`${styles.face} ${faceClassName}`}
          style={{ backgroundImage: `url(${images[faceImageIndexes[i]]})` }}
        />)}
      </div>
    </div>
  </div>
}
