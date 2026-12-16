import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useEffect, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../button/Button'
import { Icon } from '../icon/Icon'

/** A tip about the panel: the screen where it applies and what it says. */
export type Tip = { where: string; text: string }

export type TipsProps = {
  tips: Tip[]
  /** On a phone: one tip for the visit, which does not change, without the bar of the wait and the buttons. */
  compact?: boolean
  /** How long a tip stays before the next one, in milliseconds. */
  interval?: number
}

const motion = '@media (prefers-reduced-motion: no-preference)'
const fadeIn = keyframes({ from: { opacity: 0 } })
const fill = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } })

/**
 * Tips about the panel, one at a time, drawn in the light text of the dark panel beside the sign-in. It starts at a
 * tip drawn at random and goes to the next one by itself, with a thin bar that fills while the tip stays; one button
 * goes to the next tip at once and another pauses them.
 * @remarks The tips hold while the pointer is over them or the keyboard is on one of their buttons, and the wait starts
 * over when it leaves. A tip that changes by itself is not read aloud, so a screen reader is not interrupted while the
 * person fills in the form; once the person asks for the next one, the new text is read. On a phone (compact), when the
 * device asks for less motion, or with one tip, nothing changes by itself and nothing fades or fills; on a phone there
 * are no buttons, so it is one tip for the visit. With no tips it draws nothing.
 */
export function Tips({ tips, compact = false, interval = 9000 }: TipsProps): ReactElement | null {
  const { t } = useTranslation()
  const [at, setAt] = useState(() => Math.floor(Math.random() * tips.length))
  const [paused, setPaused] = useState(false)
  const [pointed, setPointed] = useState(false)
  const [focused, setFocused] = useState(false)
  const [asked, setAsked] = useState(false)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })
  const turns = tips.length > 1 && !compact
  const automatic = turns && !reduced
  const running = automatic && !paused && !pointed && !focused

  useEffect(() => {
    if (!running) return undefined
    const timer = setTimeout(() => setAt((now) => (now + 1) % tips.length), interval)
    return () => clearTimeout(timer)
  }, [running, at, interval, tips.length])

  const tip = tips[at % tips.length]
  if (!tip) return null

  const next = () => {
    setAsked(true)
    setAt((now) => (now + 1) % tips.length)
  }

  // Resume turns the tips at once, though the pointer and the keyboard are still on the button pressed; they hold
  // again on the next time the pointer or the keyboard comes into the tips.
  const resume = () => {
    setPaused(false)
    setPointed(false)
    setFocused(false)
  }

  return (
    <Box
      onMouseEnter={() => setPointed(true)}
      onMouseLeave={() => setPointed(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
      sx={{ display: 'flex', flexDirection: 'column', gap: compact ? 1 : 1.5, maxWidth: 560 }}
    >
      <Typography component="p" variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'rail.muted' }}>
        <Box component="span" sx={{ typography: 'caption', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', borderRadius: 0.75, px: 1, py: 0.25, bgcolor: 'primary.soft', color: 'primary.main' }}>
          {t('Tip')}
        </Box>
        {t('in {{where}}', { where: tip.where })}
      </Typography>
      <Typography component="p" variant={compact ? 'title' : 'headline'} aria-live={asked ? 'polite' : 'off'} sx={{ minHeight: compact ? undefined : '3.6em' }}>
        <Box component="span" key={at} sx={{ [motion]: { animation: `${fadeIn} 350ms ease-out` } }}>{tip.text}</Box>
      </Typography>
      {automatic && (
        // While the tips hold, the bar is empty; it fills from the start when they go on, as the wait does.
        <Box data-testid="tip-progress" aria-hidden sx={{ height: 3, maxWidth: 320, overflow: 'hidden', borderRadius: 999, bgcolor: 'rail.soft' }}>
          {running && <Box key={at} sx={{ height: '100%', bgcolor: 'rail.contrastText', transformOrigin: 'left', animation: `${fill} ${interval}ms linear` }} />}
        </Box>
      )}
      {turns && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignSelf: 'flex-start', ml: -1.5, color: 'rail.muted', '& .MuiButton-root:hover': { color: 'rail.contrastText' } }}>
          <Button variant="text" color="inherit" size="small" endIcon={<Icon name="Chevron" size={16} />} onClick={next}>
            {t('Next tip')}
          </Button>
          {automatic && (
            <Button variant="text" color="inherit" size="small" onClick={paused ? resume : () => setPaused(true)}>
              {paused ? t('Resume tips') : t('Pause tips')}
            </Button>
          )}
        </Box>
      )}
    </Box>
  )
}
