import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { pilotSteps } from '../content'
import { lightsUp } from '../turns'
import { waveBox } from '../wave/styles'
import { Wave } from '../wave/Wave'
import { LandingSection } from './LandingSection'

/** How a management company starts: the four steps of the pilot over a wave, with the ways to take the first one. */
export function PilotSection({ actions }: { actions: ReactNode }): ReactElement {
  const { t } = useTranslation()
  const steps = pilotSteps()
  return (
    <LandingSection id="pilot" title={t('Start with up to 3 buildings.')} aside={t('With no commitment to go on.')}>
      <Box sx={{ ...waveBox, p: { xs: 2, md: 4 }, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Wave name="managers" />
        <Box component="ol" role="list" sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
          {steps.map(({ title, text }, index) => (
            <Stack key={title} component="li" spacing={1} sx={{ p: 2.5, borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', mt: { lg: (steps.length - 1 - index) * 3 }, ...lightsUp(index, steps.length) }}>
              <Typography aria-hidden variant="hero" sx={{ color: 'primary.main', fontWeight: 500 }}>{index + 1}</Typography>
              <Typography variant="title" component="h3">{title}</Typography>
              <Typography color="text.secondary">{text}</Typography>
            </Stack>
          ))}
        </Box>
        <Box sx={{ mt: 4 }}>{actions}</Box>
      </Box>
    </LandingSection>
  )
}
