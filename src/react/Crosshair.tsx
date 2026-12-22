import attackIndicatorBackground from 'mc-assets/dist/other-textures/latest/gui/sprites/hud/crosshair_attack_indicator_background.png'
import attackIndicatorProgress from 'mc-assets/dist/other-textures/latest/gui/sprites/hud/crosshair_attack_indicator_progress.png'
import attackIndicatorFull from 'mc-assets/dist/other-textures/latest/gui/sprites/hud/crosshair_attack_indicator_full.png'
import { useSnapshot } from 'valtio'
import './Crosshair.css'
import SharedHudVars from './SharedHudVars'
import { useUseIndicatorVisual } from './useItemIndicator'
import { gameAdditionalState } from '../globalState'

export default () => {
  // In VR the HUD is a floating panel and aiming doesn't follow it, a crosshair there points at nothing
  const { inVrSession } = useSnapshot(appViewer.rendererState)
  const { itemUseSession } = useSnapshot(appViewer.playerState.reactive)
  const { attackStrength, lookingAtLivingEntity } = useSnapshot(gameAdditionalState)
  const session = itemUseSession
  const action = session?.itemSnapshot.action
  const { display: displayIndicator, progress: indicatorProgress, pending } = useUseIndicatorVisual(session)
  const alternativeIndicator = displayIndicator && action === 'SHIELD'
  const indicatorSize = 20
  const indicatorColor = pending ? '#ffd54f' : 'white'

  // Vanilla attack indicator (AttackIndicatorStatus.CROSSHAIR): background + progress while recharging,
  // the full sprite once charged while looking at a living entity
  const showAttackProgress = !inVrSession && attackStrength < 1
  const showAttackFull = !inVrSession && attackStrength >= 1 && lookingAtLivingEntity

  return <SharedHudVars>
    {!inVrSession && <div className='crosshair' />}
    {showAttackProgress && <div className='attack-indicator' style={{ backgroundImage: `url(${attackIndicatorBackground})` }}>
      <div
        className='attack-indicator-progress'
        style={{
          width: `${Math.round(attackStrength * 16)}px`,
          backgroundImage: `url(${attackIndicatorProgress})`,
        }}
      />
    </div>}
    {showAttackFull && <div
      className='attack-indicator attack-indicator-full'
      style={{ backgroundImage: `url(${attackIndicatorFull})` }}
    />}
    {displayIndicator && <div
      className={pending ? 'crosshair-indicator crosshair-indicator-pending' : 'crosshair-indicator'} style={{
      //@ts-expect-error
        '--crosshair-indicator-size': `${indicatorSize}px`,
        borderLeft: `solid ${indicatorSize * indicatorProgress}px ${indicatorColor}`,
        backgroundColor: alternativeIndicator ? 'dodgerblue' : undefined,
      }}
    />}
  </SharedHudVars>
}
