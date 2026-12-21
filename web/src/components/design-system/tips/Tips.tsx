import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useEffect, useEffectEvent, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../button/Button'
import { Icon } from '../icon/Icon'

/** A tip about the panel: the screen where it applies and what it says. */
export type Tip = { where: string; text: string }

export type TipsProps = {
  tips: Tip[]
  /** On a phone: one tip for the visit, which does not change, without the bar of the wait and the button. */
  compact?: boolean
  /** How long a tip stays before the next one, in milliseconds. */
  interval?: number
  /** Told each time another tip takes the place of the one on screen, by itself or by the button. */
  onTurn?: () => void
}

const motion = '@media (prefers-reduced-motion: no-preference)'
const slideIn = keyframes({ from: { opacity: 0, transform: 'translateX(32px)' } })
const fill = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } })

/**
 * Tips about the panel, one at a time, drawn in the light text of the dark panel beside the sign-in. It starts at a
 * tip drawn at random and goes to the next one by itself, with a thin bar that fills while the tip stays; a button goes
 * to the next tip at once.
 * @remarks The tips hold while the pointer is over them or the keyboard is on their button, and the wait starts
 * over when it leaves. A tip that changes by itself is not read aloud, so a screen reader is not interrupted while the
 * person fills in the form; once the person asks for the next one, the new text is read. On a phone (compact), when the
 * device asks for less motion, or with one tip, nothing changes by itself and nothing fades or fills; on a phone there
 * is no button, so it is one tip for the visit. With no tips it draws nothing.
 */
export function Tips({ tips, compact = false, interval = 9000, onTurn }: TipsProps): ReactElement | null {
  const { t } = useTranslation()
  const [at, setAt] = useState(() => Math.floor(Math.random() * tips.length))
  const [pointed, setPointed] = useState(false)
  const [focused, setFocused] = useState(false)
  const [turned, setTurned] = useState(false)
  const [asked, setAsked] = useState(false)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })
  const turns = tips.length > 1 && !compact
  const automatic = turns && !reduced
  const running = automatic && !pointed && !focused

  const turn = () => {
    setTurned(true)
    setAt((now) => (now + 1) % tips.length)
    onTurn?.()
  }
  const turnByItself = useEffectEvent(turn)

  useEffect(() => {
    if (!running) return undefined
    const timer = setTimeout(() => turnByItself(), interval)
    return () => clearTimeout(timer)
  }, [running, at, interval, tips.length])

  const tip = tips[at % tips.length]
  if (!tip) return null

  const next = () => {
    setAsked(true)
    turn()
  }

  return (
    <Box
      onMouseEnter={() => setPointed(true)}
      onMouseLeave={() => setPointed(false)}
      // A click also leaves the focus on the button, but only the keyboard holds the tips: they go on once the pointer leaves.
      onFocus={(event) => setFocused(event.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      sx={{ display: 'flex', flexDirection: 'column', gap: compact ? 1 : 1.5, maxWidth: 560 }}
    >
      <Typography component="p" variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'rail.muted' }}>
        <Box component="span" sx={{ typography: 'caption', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', borderRadius: 0.75, px: 1, py: 0.25, bgcolor: 'primary.soft', color: 'primary.main' }}>
          {t('Tip')}
        </Box>
        {t('in {{where}}', { where: tip.where })}
      </Typography>
      <Typography component="p" variant={compact ? 'title' : 'headline'} aria-live={asked ? 'polite' : 'off'} sx={{ minHeight: compact ? undefined : '3.6em' }}>
        <Box component="span" key={at} sx={{
          display: 'block', textWrap: 'balance',
          background: 'linear-gradient(100deg, var(--mui-palette-rail-contrastText) 25%, var(--mui-palette-rail-glow))',
          backgroundClip: 'text', color: 'transparent',
          // High contrast drops the background, and the text with it.
          '@media (forced-colors: active)': { background: 'none', color: 'CanvasText' },
          // The first tip is there with the page; only the ones that take its place slide in.
          [motion]: { animation: turned ? `${slideIn} 900ms cubic-bezier(0.2, 0.7, 0.2, 1) both` : undefined },
        }}>{tip.text}</Box>
      </Typography>
      {automatic && (
        // While the tips hold, the bar is empty; it fills from the start when they go on, as the wait does.
        <Box data-testid="tip-progress" aria-hidden sx={{ height: 3, maxWidth: 320, overflow: 'hidden', borderRadius: 999, bgcolor: 'rail.soft' }}>
          {running && <Box key={at} sx={{ height: '100%', bgcolor: 'rail.contrastText', transformOrigin: 'left', animation: `${fill} ${interval}ms linear` }} />}
        </Box>
      )}
      {turns && (
        <Box sx={{ display: 'flex', alignSelf: 'flex-start', ml: -1.5, color: 'rail.muted', '& .MuiButton-root:hover': { color: 'rail.contrastText' } }}>
          <Button variant="text" color="inherit" size="small" endIcon={<Icon name="Chevron" size={16} />} onClick={next}>
            {t('Next tip')}
          </Button>
        </Box>
      )}
    </Box>
  )
}
