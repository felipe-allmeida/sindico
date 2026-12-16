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
import { landingContainer, railAction } from '../LandingLayout'
import { ProposalButton } from '../ProposalButton'

type HeroSectionProps = { contactUrl: string | null; title: ReactElement }

export function HeroSection({ contactUrl, title }: HeroSectionProps): ReactElement {
  return (
    <Box component="section" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText', pb: { xs: 5, md: 8 }, pt: { xs: 3, md: 6 } }}>
      <Container maxWidth={false} sx={{ ...landingContainer, display: 'grid', gap: { xs: 4, md: 6 }, gridTemplateColumns: { md: 'minmax(0, 1.1fr) minmax(0, 0.9fr)' }, alignItems: 'center' }}>
        <Stack spacing={2.5} sx={{ alignItems: { sm: 'flex-start' } }}>
          {title}
          <Typography variant="title" component="p" sx={{ fontWeight: 400, opacity: 0.9 }}>
            {serviceSummary()}
          </Typography>
          {contactUrl && <ProposalButton href={contactUrl} sx={railAction} />}
        </Stack>
        <Preview />
      </Container>
    </Box>
  )
}

/** A drawing of the commitments screen, with made-up numbers, so a visitor sees what the panel shows. */
function Preview(): ReactElement {
  const { t } = useTranslation()
  const obligations: { name: string; state: string; tone: Tone }[] = [
    { name: t('Building insurance'), state: t('Up to date'), tone: 'good' },
    { name: t('Elevator report'), state: t('Due in 12 days'), tone: 'wait' },
  ]
  return (
    <Stack component="figure" spacing={1}>
      <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, color: 'text.primary' }}>
        <Stack spacing={2}>
          <Typography variant="title" component="p" sx={{ fontWeight: 700 }}>{t('Commitments of the month')}</Typography>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Ring percent={96} animate />
            <Typography variant="body2">{t('Requests answered within 4 business hours')}</Typography>
          </Stack>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Ring percent={100} animate />
            <Typography variant="body2">{t('Expenses with a receipt')}</Typography>
          </Stack>
          <Box component="ul" sx={{ borderTop: 1, borderColor: 'divider' }}>
            {obligations.map((o) => (
              <Box component="li" key={o.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, py: 1, borderBottom: 1, borderColor: 'divider' }}>
                <Typography variant="body2">{o.name}</Typography>
                <StatusTag tone={o.tone}>{o.state}</StatusTag>
              </Box>
            ))}
          </Box>
        </Stack>
      </Paper>
      <Typography component="figcaption" variant="caption" sx={{ opacity: 0.8 }}>{t('Example of the commitments screen, with made-up numbers.')}</Typography>
    </Stack>
  )
}
