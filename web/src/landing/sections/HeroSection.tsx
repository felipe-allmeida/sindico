import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Ring } from '../../components/design-system/ring/Ring'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { landingContainer } from '../LandingLayout'

type HeroSectionProps = {
  title: ReactElement
  /** The sentence under the title. */
  lead: string
  /** A short note above the title, such as the offer of the page. */
  badge?: string
  /** The ways to start a conversation. */
  actions?: ReactNode
}

/** The opening of a page: its title, what it offers and a drawing of the panel. */
export function HeroSection({ title, lead, badge, actions }: HeroSectionProps): ReactElement {
  return (
    <Box component="section" sx={{
      bgcolor: 'rail.main', color: 'rail.contrastText', overflow: 'clip',
      display: 'flex', alignItems: 'center', minHeight: { md: 'clamp(520px, 72svh, 720px)' },
      py: { xs: 7, md: 10, lg: 12 },
    }}>
      <Container maxWidth={false} sx={{
        ...landingContainer, display: 'grid', alignItems: 'center', gap: { xs: 4, md: 6, lg: 8 },
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 0.9fr)' },
      }}>
        <Stack spacing={actions ? 4 : 6} sx={{ alignItems: { sm: 'flex-start' } }}>
          {badge && (
            <Typography component="p" variant="body2" data-landing-badge sx={{
              px: 1.5, py: 0.5, borderRadius: 999, border: 1, borderColor: 'rail.contrastText', fontWeight: 600,
              alignSelf: 'flex-start',
            }}>
              {badge}
            </Typography>
          )}
          {title}
          <Typography variant="title" component="p" sx={{ maxWidth: '46ch', fontWeight: 400, color: 'rail.muted' }}>
            {lead}
          </Typography>
          {actions}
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
    { percent: 80, label: t('Quotes for every hiring') },
  ]
  const obligations: { name: string; state: string; tone: Tone }[] = [
    { name: t('Building insurance'), state: t('Up to date'), tone: 'good' },
    { name: t('Refill of the fire extinguishers'), state: t('Up to date'), tone: 'good' },
    { name: t('Elevator report'), state: t('Due in 12 days'), tone: 'wait' },
    { name: t('Fire department permit (AVCB)'), state: t('Up to date'), tone: 'good' },
    { name: t('Lightning rod report'), state: t('Up to date'), tone: 'good' },
    { name: t('Cleaning of the water tanks'), state: t('Overdue'), tone: 'bad' },
  ]
  return (
    <Stack component="figure" spacing={1} sx={{
      position: 'relative', isolation: 'isolate',
      '&::before, &::after': { content: '""', position: 'absolute', zIndex: -1, pointerEvents: 'none' },
      '&::before': {
        inset: { xs: '-28% -26%', md: '-32% -44%' },
        backgroundImage: 'radial-gradient(ellipse, var(--mui-palette-rail-soft) 20%, transparent 72%)',
      },
      '&::after': {
        inset: { xs: '-20% -22%', md: '-24% -38%' },
        backgroundImage: [
          'linear-gradient(to right, var(--mui-palette-rail-contrastText) 1px, transparent 1px)',
          'linear-gradient(to bottom, var(--mui-palette-rail-contrastText) 1px, transparent 1px)',
        ].join(', '),
        backgroundSize: '48px 64px',
        maskImage: 'radial-gradient(ellipse, black 28%, transparent 72%)',
        opacity: 0.16,
      },
    }}>
      <Paper variant="outlined" sx={{ p: { xs: 2.5, lg: 4 }, borderRadius: 2, color: 'text.primary' }}>
        <Stack spacing={2}>
          <Typography variant="title" component="p" sx={{ fontWeight: 700 }}>{t('Commitments of the month')}</Typography>
          {metrics.map(({ percent, label }, index) => (
            <Stack key={label} direction="row" spacing={2} sx={{
              display: { xs: index < 2 ? 'flex' : 'none', md: 'flex' }, alignItems: 'center',
            }}>
              <Ring percent={percent} animate />
              <Typography variant="body2">{label}</Typography>
            </Stack>
          ))}
          <Box component="ul" sx={{
            borderTop: 1, borderColor: 'divider',
            '& > li:nth-of-type(n + 3)': { display: { xs: 'none', md: 'flex' } },
          }}>
            {obligations.map((o) => (
              <Box component="li" key={o.name} sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1, py: 1, borderBottom: 1, borderColor: 'divider' }}>
                <Typography variant="body2">{o.name}</Typography>
                <StatusTag tone={o.tone}>{o.state}</StatusTag>
              </Box>
            ))}
          </Box>
        </Stack>
      </Paper>
    </Stack>
  )
}
