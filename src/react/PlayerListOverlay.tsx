import ping1 from 'mc-assets/dist/other-textures/latest/gui/sprites/icon/ping_1.png'
import ping2 from 'mc-assets/dist/other-textures/latest/gui/sprites/icon/ping_2.png'
import ping3 from 'mc-assets/dist/other-textures/latest/gui/sprites/icon/ping_3.png'
import ping4 from 'mc-assets/dist/other-textures/latest/gui/sprites/icon/ping_4.png'
import ping5 from 'mc-assets/dist/other-textures/latest/gui/sprites/icon/ping_5.png'
import pingUnknown from 'mc-assets/dist/other-textures/latest/gui/sprites/icon/ping_unknown.png'
import { getPingLevel } from '../core/pingLevel'
import MessageFormattedString from './MessageFormattedString'
import './PlayerListOverlay.css'


type PlayersLists = Array<Array<Pick<import('mineflayer').Player, 'uuid' | 'displayName' | 'username' | 'ping'>>>

type PlayerListOverlayProps = {
  playersLists: PlayersLists,
  clientId: string,
  tablistHeader: string | Record<string, any> | null,
  tablistFooter: string | Record<string, any> | null,
  style?: React.CSSProperties
}

const PING_ICONS = { 1: ping1, 2: ping2, 3: ping3, 4: ping4, 5: ping5, unknown: pingUnknown }

/** Vanilla PlayerListHud signal bars (150/300/600/1000 ms steps, unknown when not sent) */
export const getPingIcon = (ping: number | undefined) => PING_ICONS[getPingLevel(ping)]

const hasText = (message: PlayerListOverlayProps['tablistHeader']) => message !== null && message !== undefined && message !== '' && JSON.stringify(message) !== '{"text":""}'

/** Like vanilla: header, players and footer, no server address (it was shown as "Server IP:", empty in singleplayer). */
export default ({ playersLists, clientId, tablistHeader, tablistFooter, style }: PlayerListOverlayProps) => {

  return <div className="playerlist-container" id="playerlist-container" style={style}>
    {hasText(tablistHeader) && <div className='playerlist-header'>
      <MessageFormattedString message={tablistHeader} />
    </div>}
    <div className="player-lists">
      {playersLists.map((list, index) => (
        <div key={index} className="player-list">
          {list.map(player => (
            <div key={player.uuid ?? player.username} className={`playerlist-entry${clientId === player.uuid ? ' active-player' : ''}`} id={`plist-player-${player.uuid}`}>
              <MessageFormattedString message={player.displayName ?? player.username} />
              <img className="playerlist-ping" src={getPingIcon(player.ping)} alt="" aria-hidden />
            </div>
          ))}
        </div>
      ))}
    </div>
    {hasText(tablistFooter) && <div className='playerlist-footer'>
      <MessageFormattedString message={tablistFooter} />
    </div>}
  </div>
}
