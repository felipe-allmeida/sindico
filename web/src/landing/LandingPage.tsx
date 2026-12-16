import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Accordion } from '../components/design-system/accordion/Accordion'
import { Card } from '../components/design-system/card/Card'
import { Icon } from '../components/design-system/icon/Icon'
import { Ring } from '../components/design-system/ring/Ring'
import { StatusTag, type Tone } from '../components/design-system/status-tag/StatusTag'
import { Stepper } from '../components/design-system/stepper/Stepper'
import { Chats } from './Chats'
import { salesContactUrl } from './contact'
import { hiringSteps, questions, services, serviceSummary, steps } from './content'
import { landingContainer, LandingLayout, railAction } from './LandingLayout'
import { ProposalButton } from './ProposalButton'
import { ResidentOverview } from './ResidentOverview'

export type LandingPageProps = {
  /** The WhatsApp number of the service; empty hides the buttons that start a conversation. */
  whatsApp: string
}

/** The public page at the root of the address: what the service is, how it works and how to talk about it. */
export function LandingPage({ whatsApp }: LandingPageProps): ReactElement {
  const { t } = useTranslation()
  const talk = salesContactUrl(whatsApp)

  return (
    <LandingLayout contactUrl={talk}>
      <Box component="section" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText', pb: { xs: 5, md: 8 }, pt: { xs: 3, md: 6 } }}>
        <Container maxWidth={false} sx={{ ...landingContainer, display: 'grid', gap: { xs: 4, md: 6 }, gridTemplateColumns: { md: 'minmax(0, 1.1fr) minmax(0, 0.9fr)' }, alignItems: 'center' }}>
          <Stack spacing={2.5} sx={{ alignItems: { sm: 'flex-start' } }}>
            <Typography variant="display" component="h1" sx={{ typography: { md: 'hero' } }}>
              {t('Professional management for your condominium')}
            </Typography>
            <Typography variant="title" component="p" sx={{ fontWeight: 400, opacity: 0.9 }}>
              {serviceSummary()}
            </Typography>
            {talk && <ProposalButton href={talk} sx={railAction} />}
          </Stack>
          <Preview />
        </Container>
      </Box>

      <Section id="how-it-works" title={t('How it works')}>
        <ServiceFlow />
      </Section>

      <Section id="services" title={t('What our manager does')}>
        <ServiceCards />
      </Section>

      <Section id="whatsapp" title={t('What the conversation on WhatsApp looks like')}>
        <Stack spacing={2.5}>
          <Typography variant="title" component="p" sx={{ fontWeight: 400, maxWidth: '48rem' }}>
            {t('The resident writes as to a person, and the assistant answers at any hour. Examples with made-up data.')}
          </Typography>
          <Chats />
        </Stack>
      </Section>

      <Section id="on-your-phone" title={t('What the building follows on the phone')}>
        <ResidentOverview />
      </Section>

      <Section id="how-to-hire" title={t('How to hire')}>
        <Stack spacing={3}>
          <Stepper steps={hiringSteps()} />
          {talk && (
            <ProposalButton href={talk} variant="outlined"
              sx={{ alignSelf: { sm: 'flex-start' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 } }} />
          )}
        </Stack>
      </Section>

      <Section id="faq" title={t('Frequent questions')}>
        <Stack spacing={1} sx={{ width: '100%', maxWidth: 820 }}>
          {questions().map((q) => (
            <Accordion key={q.title} title={q.title} native><Typography>{q.text}</Typography></Accordion>
          ))}
        </Stack>
      </Section>
    </LandingLayout>
  )
}

type SectionProps = { id: string; title: string; children: ReactElement }

/** A part of the page with its heading and a surface that alternates with its neighbors. */
function Section({ id, title, children }: SectionProps): ReactElement {
  return (
    <Box component="section" id={id} sx={{
      py: { xs: 5, md: 7 }, bgcolor: 'background.default',
      '&:nth-of-type(odd)': { bgcolor: 'background.paper' },
    }}>
      <Container maxWidth={false} sx={landingContainer}>
        <Stack spacing={3}>
          <Typography variant="headline" component="h2">{title}</Typography>
          {children}
        </Stack>
      </Container>
    </Box>
  )
}

/** The service sequence, connected across wide screens and stacked on phones. */
function ServiceFlow(): ReactElement {
  const flow = steps()
  return (
    <Box component="ol" role="list" sx={{
      display: 'grid', gap: { xs: 2.5, md: 4 }, gridTemplateColumns: { md: 'repeat(3, minmax(0, 1fr))' },
    }}>
      {flow.map(({ icon, title, text }, index) => (
        <Stack key={title} component="li" direction={{ xs: 'row', md: 'column' }} spacing={1.5} sx={{ position: 'relative' }}>
          <Box sx={{ display: 'grid', flex: 'none', placeItems: 'center', width: 48, height: 48, borderRadius: 999, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
            <Icon name={icon} size={24} />
          </Box>
          {index < flow.length - 1 && (
            <Box aria-hidden="true" sx={{
              display: { xs: 'none', md: 'flex' }, alignItems: 'center', position: 'absolute',
              top: 15, left: 60, right: -20, color: 'primary.main',
            }}>
              <Box sx={{ flex: 1, borderTop: 1, borderColor: 'divider' }} />
              <Icon name="Chevron" size={18} />
            </Box>
          )}
          <Stack spacing={0.5}>
            <Typography variant="title" component="h3">{title}</Typography>
            <Typography color="text.secondary">{text}</Typography>
          </Stack>
        </Stack>
      ))}
    </Box>
  )
}

/** The work the manager takes on and the scope that stays with the administrator. */
function ServiceCards(): ReactElement {
  return (
    <Box component="ul" role="list" sx={{
      display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
      '& > li': { display: 'grid' },
    }}>
      {services().map(({ icon, title, text }) => (
        <Box key={title} component="li">
          <Card>
            <Stack spacing={1.5}>
              <Box sx={{ display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 1.5, bgcolor: 'primary.soft', color: 'primary.main' }}>
                <Icon name={icon} size={24} />
              </Box>
              <Typography variant="title" component="h3">{title}</Typography>
              <Typography color="text.secondary">{text}</Typography>
            </Stack>
          </Card>
        </Box>
      ))}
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
            <Ring percent={96} />
            <Typography variant="body2">{t('Requests answered within 4 business hours')}</Typography>
          </Stack>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Ring percent={100} />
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
