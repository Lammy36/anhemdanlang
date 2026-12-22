import { useEffect, useState } from 'react'
import { useFloating, offset as offsetMiddleware, Placement } from '@floating-ui/react'
import Button from './Button'

interface Props extends React.ComponentProps<typeof Button> {
  initialTooltip: {
    content: string
    placement?: Placement
    localStorageKey?: string | null
    offset?: number
  }
  alwaysTooltip?: string
}

const GAP = 0

export default ({ initialTooltip, alwaysTooltip, ...args }: Props) => {
  const { localStorageKey = 'firstTimeTooltip', offset = 0 } = initialTooltip
  const [showTooltips, setShowTooltips] = useState(alwaysTooltip || (localStorageKey ? localStorage[localStorageKey] !== 'false' : true))

  useEffect(() => {
    let timeout
    function hide () {
      if (!localStorageKey) return
      localStorage[localStorageKey] = 'false'
      setShowTooltips(false)
    }
    if (showTooltips && localStorageKey) {
      // todo wait for user interaction mouseoe
      timeout = setTimeout(() => {
        hide()
      }, 10_000)
    }

    return () => {
      // unmounted, probably switched view
      if (timeout) clearTimeout(timeout)
      hide()
    }
  }, [])

  const { refs, floatingStyles } = useFloating({
    middleware: [
      offsetMiddleware(GAP + offset),
    ],
    placement: initialTooltip.placement,
  })

  return <>
    <Button {...args} rootRef={refs.setReference} />
    {/* Vanilla tooltip: #100010 background, 1px purple gradient frame (#5000FF -> #28007F), 8px Mojangles */}
    <div
      ref={refs.setFloating}
      style={{
        ...floatingStyles,
        background: 'var(--mc-tooltip-bg, #100010)',
        border: '1px solid var(--mc-tooltip-border, #5000ff)',
        borderImage: 'linear-gradient(to bottom right, #5000ff, #28007f) 1',
        boxShadow: '0 0 0 1px #100010',
        color: 'var(--mc-text, #fff)',
        fontFamily: 'var(--mc-font, mojangles, minecraft, monospace)',
        fontSize: 'var(--mc-font-size, 8px)',
        lineHeight: 'var(--mc-line-height, 9px)',
        textShadow: 'var(--mc-text-shadow, 1px 1px #3f3f3f)',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        userSelect: 'text',
        padding: '3px 4px',
        opacity: showTooltips ? 1 : 0,
        transition: 'opacity 0.3s ease-in-out',
        zIndex: 11
      }}
    >
      {alwaysTooltip || initialTooltip.content}
    </div>
  </>
}
