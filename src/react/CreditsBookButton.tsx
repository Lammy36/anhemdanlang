import { showModal } from '../globalState'
import Button from './Button'
import { pixelartIcons } from './PixelartIcon'

export default () => {
  return <Button
    style={{ width: 20 }}
    icon={pixelartIcons.book}
    onClick={() => showModal({ reactType: 'credits-about' })}
    aria-label="Credits"
    title="Credits"
  />
}
