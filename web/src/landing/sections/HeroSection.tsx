import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Ring } from '../../components/design-system/ring/Ring'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { serviceSummary } from '../content'
import { landingContainer } from '../LandingLayout'
// import { landingContainer, railAction } from '../LandingLayout'
// import { ProposalButton } from '../ProposalButton'

type HeroSectionProps = { contactUrl: string | null; title: ReactElement }

export function HeroSection({ title }: HeroSectionProps): ReactElement {
  return (
    <Box component="section" sx={{
      bgcolor: 'rail.main', color: 'rail.contrastText',
      backgroundImage: 'radial-gradient(ellipse at 76% 58%, var(--mui-palette-rail-soft), transparent 66%)',
    }}>
      <Container maxWidth={false} sx={{
        ...landingContainer, display: 'flex', alignItems: 'center', flexDirection: 'column',
        gap: { xs: 4, md: 6, lg: 8 }, py: { xs: 5, md: 7, lg: 10 },
        // minHeight: { lg: 'min(720px, 82svh)' },
        // gridTemplateColumns: { md: 'minmax(0, 1fr) minmax(0, 1fr)' },
      }}>
        <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
          {title}
          <Typography variant="title" component="p" sx={{ maxWidth: '46ch', fontWeight: 400, color: 'rail.muted' }}>
            {serviceSummary()}
          </Typography>
          {/* {contactUrl && <ProposalButton href={contactUrl} sx={{ ...railAction, minHeight: 48, maxWidth: 200 }} />} */}
        </Stack>
        <Preview />
      </Container>
    </Box>
  )
}

/** A drawing of the commitments screen, with made-up numbers, so a visitor sees what the panel shows. */
function Preview(): ReactElement {
  const { t } = useTranslation()
  const metrics = [
    { percent: 96, label: t('Requests answered within 4 business hours') },
    { percent: 100, label: t('Expenses with a receipt') },
  ]
  const obligations: { name: string; state: string; tone: Tone }[] = [
    { name: t('Building insurance'), state: t('Up to date'), tone: 'good' },
    { name: t('Refill of the fire extinguishers'), state: t('Up to date'), tone: 'good' },
    { name: t('Elevator report'), state: t('Due in 12 days'), tone: 'wait' },
    { name: t('Update the notice board'), state: t('Overdue by 1 day'), tone: 'bad' },
  ]
  return (
    <Stack component="figure" spacing={1} sx={{ width: '100%', maxWidth: 540, justifySelf: 'center' }}>
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: 2, color: 'text.primary' }}>
        <Stack spacing={2}>
          <Typography variant="heading" component="p">{t('Commitments of the month')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: { xs: 1, sm: 1.5 } }}>
            {metrics.map(({ percent, label }) => (
              <Stack key={label} spacing={1} sx={{ alignItems: 'center', p: { xs: 1, sm: 1.5 }, bgcolor: 'background.raised', borderRadius: 1.5, textAlign: 'center' }}>
                <Ring percent={percent} animate />
                <Typography variant="body2" color="text.secondary">{label}</Typography>
              </Stack>
            ))}
          </Box>
          <Box component="ul" sx={{ borderTop: 1, borderColor: 'divider' }}>
            {obligations.map((o) => (
              <Box component="li" key={o.name} sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, py: 1, borderBottom: 1, borderColor: 'divider' }}>
                <Typography variant="body2">{o.name}</Typography>
                <StatusTag tone={o.tone}>{o.state}</StatusTag>
              </Box>
            ))}
          </Box>
        </Stack>
      </Paper>
      {/* <Typography component="figcaption" variant="caption" sx={{ opacity: 0.8 }}>{t('Example of the commitments screen, with made-up numbers.')}</Typography> */}
    </Stack>
  )
}
