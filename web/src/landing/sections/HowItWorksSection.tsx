import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { steps, type TopicWithIcon } from '../content'
import { LandingSection } from './LandingSection'

const pulseDuration = 560
const fillDuration = 480
const stepDuration = pulseDuration + fillDuration
const fadeDelay = 500
const fadeDuration = 440
const loopPause = 2000
const motion = '@media (prefers-reduced-motion: no-preference)'
const emptyFill = 'inset(var(--arrow-fill-inset))'
const arrowLine = {
  flex: 1,
  borderStyle: 'solid',
  borderWidth: { xs: '0 0 0 1px', md: '1px 0 0' },
} as const

type HowItWorksSectionProps = { title?: string; lead?: string; flow?: TopicWithIcon[] }

/** The service sequence, connected across wide screens and stacked on phones. */
export function HowItWorksSection({ title, lead, flow = steps() }: HowItWorksSectionProps): ReactElement {
  const { t } = useTranslation()
  const fadeStart = (flow.length - 1) * stepDuration + pulseDuration + fadeDelay
  const pauseStart = fadeStart + fadeDuration
  const loopDuration = pauseStart + loopPause
  const at = (milliseconds: number): string => `${milliseconds / loopDuration * 100}%`
  const pulse = keyframes({
    from: { transform: 'scale(1)', animationTimingFunction: 'ease-out' },
    [at(pulseDuration / 2)]: { transform: 'scale(1.16)', animationTimingFunction: 'ease-in-out' },
    [`${at(pulseDuration)}, to`]: { transform: 'scale(1)' },
  })
  const fillArrow = (index: number): string => {
    const start = index * stepDuration + pulseDuration
    const fill = keyframes({
      [`from, ${at(start)}`]: { clipPath: emptyFill, opacity: 1 },
      [at(start + fillDuration)]: { clipPath: 'inset(0)' },
      [at(fadeStart)]: { opacity: 1, animationTimingFunction: 'ease-in-out' },
      [`${at(pauseStart)}, to`]: { clipPath: 'inset(0)', opacity: 0 },
    })
    return `${fill} ${loopDuration}ms linear infinite`
  }

  return (
    <LandingSection id="how-it-works" title={title ?? t('How it works')} lead={lead}>
      <Box component="ol" role="list" sx={{
        display: 'grid', gap: { xs: 2.5, md: 4 },
        gridAutoRows: { xs: '1fr', md: 'auto' }, gridTemplateColumns: { md: 'repeat(3, minmax(0, 1fr))' },
      }}>
        {flow.map(({ icon, title, text }, index) => (
          <Stack key={title} component="li" direction={{ xs: 'row', md: 'column' }} spacing={1.5} sx={{ position: 'relative' }}>
            <Box sx={{
              display: 'grid', flex: 'none', placeItems: 'center', width: 48, height: 48,
              borderRadius: 999, bgcolor: 'primary.main', color: 'primary.contrastText',
              [motion]: { animation: `${pulse} ${loopDuration}ms ${index * stepDuration}ms linear infinite` },
            }}>
              <Icon name={icon} size={24} />
            </Box>
            {index < flow.length - 1 && (
              <Box aria-hidden="true" sx={{
                display: 'flex', flexDirection: { xs: 'column', md: 'row' },
                alignItems: 'center', position: 'absolute', color: 'primary.main',
                top: { xs: 56, md: 15 }, left: { xs: 15, md: 60 },
                bottom: { xs: -12, md: 'auto' }, right: { xs: 'auto', md: -20 },
                '& svg': { transform: { xs: 'rotate(90deg)', md: 'none' } },
              }}>
                <Box sx={{ ...arrowLine, borderColor: 'divider' }} />
                <Icon name="Chevron" size={18} />
                <Box sx={{
                  display: 'flex', flexDirection: 'inherit', alignItems: 'center', position: 'absolute', inset: 0,
                  '--arrow-fill-inset': { xs: '0 0 100% 0', md: '0 100% 0 0' },
                  color: 'primary.light', clipPath: emptyFill,
                  [motion]: { animation: fillArrow(index) },
                }}>
                  <Box sx={arrowLine} />
                  <Icon name="Chevron" size={18} />
                </Box>
              </Box>
            )}
            <Stack spacing={0.5}>
              <Typography variant="title" component="h3">{title}</Typography>
              <Typography color="text.secondary">{text}</Typography>
            </Stack>
          </Stack>
        ))}
      </Box>
    </LandingSection>
  )
}
