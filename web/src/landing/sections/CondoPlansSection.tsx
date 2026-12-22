import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { condoPlans, condoSteps } from '../content'
import { GoodMark } from '../GoodMark'
import { waveBox } from '../wave/styles'
import { Wave } from '../wave/Wave'
import { LandingSection } from './LandingSection'

/** The two ways a condominium hires: the tool alone, with the steps to start, or with a professional manager. */
export function CondoPlansSection({ actions }: { actions: ReactNode }): ReactElement {
  const { t } = useTranslation()
  const [tool, service] = condoPlans()
  const card = { ...waveBox, alignItems: 'flex-start', p: { xs: 2.5, md: 4 }, borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' } as const
  return (
    <LandingSection id="how-to-hire" title={t('With the manager you already have, or with ours.')} aside={t('The tool is the same.')}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.6fr) minmax(0, 1fr)' } }}>
        <Stack component="article" spacing={2.5} sx={card}>
          <Wave name="managers" top="30%" />
          <Typography variant="headline" component="h3" sx={{ fontWeight: 500 }}>{tool!.title}</Typography>
          <Typography color="text.secondary">{tool!.text}</Typography>
          <Box component="ol" role="list" sx={{ width: '100%', p: 2.5, borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', display: 'grid', columnGap: 3, rowGap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
            {condoSteps().map(({ title, text }, index) => (
              <Box key={title} component="li" sx={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 1.5 }}>
                <GoodMark>{index + 1}</GoodMark>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
                  <Typography variant="body2" color="text.secondary">{text}</Typography>
                </Box>
              </Box>
            ))}
          </Box>
          {actions}
        </Stack>
        <Stack component="article" spacing={2.5} sx={card}>
          <Wave name="closing" top="30%" />
          <Typography variant="headline" component="h3" sx={{ fontWeight: 500 }}>{service!.title}</Typography>
          <Typography color="text.secondary">{service!.text}</Typography>
          <Box sx={{ mt: 'auto', pt: 1 }}><Button href={service!.path} variant="outlined" size="large" sx={{ bgcolor: 'background.paper', '&:hover': { bgcolor: 'primary.soft' } }}>{service!.action}</Button></Box>
        </Stack>
      </Box>
    </LandingSection>
  )
}
