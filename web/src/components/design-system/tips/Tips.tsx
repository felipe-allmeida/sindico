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
  /** On a phone: the tip alone, without the bar of the wait and the button to the next one. */
  compact?: boolean
  /** How long a tip stays before the next one, in milliseconds. */
  interval?: number
}

const motion = '@media (prefers-reduced-motion: no-preference)'
const fadeIn = keyframes({ from: { opacity: 0 } })
const fill = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } })

/**
 * Tips about the panel, one at a time, drawn in the light text of the dark panel beside the sign-in. It starts at a
 * tip drawn at random and goes to the next one by itself, with a thin bar that fills while the tip stays, and a button
 * goes to the next one at once. The text is read aloud when it changes.
 * @remarks When the device asks for less motion, a tip stays until the button is pressed and nothing fades or fills.
 * With one tip there is nothing to go to, and with none it draws nothing.
 */
export function Tips({ tips, compact = false, interval = 9000 }: TipsProps): ReactElement | null {
  const { t } = useTranslation()
  const [at, setAt] = useState(() => Math.floor(Math.random() * tips.length))
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true })
  const turns = tips.length > 1
  const rotating = turns && !reduced

  useEffect(() => {
    if (!rotating) return undefined
    const timer = setTimeout(() => setAt((now) => (now + 1) % tips.length), interval)
    return () => clearTimeout(timer)
  }, [rotating, at, interval, tips.length])

  const tip = tips[at % tips.length]
  if (!tip) return null

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: compact ? 1 : 1.5, maxWidth: 560 }}>
      <Typography component="p" variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'rail.muted' }}>
        <Box component="span" sx={{ typography: 'caption', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', borderRadius: 0.75, px: 1, py: 0.25, bgcolor: 'primary.soft', color: 'primary.main' }}>
          {t('Tip')}
        </Box>
        {t('in {{where}}', { where: tip.where })}
      </Typography>
      <Typography component="p" variant={compact ? 'title' : 'headline'} aria-live="polite" sx={{ minHeight: compact ? undefined : '3.6em' }}>
        <Box component="span" key={at} sx={{ [motion]: { animation: `${fadeIn} 350ms ease-out` } }}>{tip.text}</Box>
      </Typography>
      {rotating && !compact && (
        <Box data-testid="tip-progress" aria-hidden sx={{ height: 3, maxWidth: 320, overflow: 'hidden', borderRadius: 999, bgcolor: 'rail.soft' }}>
          <Box key={at} sx={{ height: '100%', bgcolor: 'rail.contrastText', transformOrigin: 'left', animation: `${fill} ${interval}ms linear` }} />
        </Box>
      )}
      {turns && !compact && (
        <Box sx={{ alignSelf: 'flex-start', ml: -1.5, color: 'rail.muted', '&:hover': { color: 'rail.contrastText' } }}>
          <Button variant="text" color="inherit" size="small" endIcon={<Icon name="Chevron" size={16} />} onClick={() => setAt((now) => (now + 1) % tips.length)}>
            {t('Next tip')}
          </Button>
        </Box>
      )}
    </Box>
  )
}
