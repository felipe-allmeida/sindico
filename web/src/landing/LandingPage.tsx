import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ComponentType, ReactElement, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Ring } from '../components/base/Ring'
import { StatusTag, type Tone } from '../components/base/StatusTag'
import { BellIcon, CalendarIcon, ChatBubbleIcon, ChecklistIcon, MailOpenIcon, WalletIcon } from '../components/icons'
import { whatsAppLink } from './contact'

/** Where Sign in leads: the panel, which asks for the sign-in when there is no session. */
const panelAddress = '/app/'

export type LandingPageProps = {
  /** The WhatsApp number of the service; empty hides the buttons that start a conversation. */
  whatsApp: string
}

/** The public page at the root of the address: what the service is, how it works and how to talk about it. */
export function LandingPage({ whatsApp }: LandingPageProps): ReactElement {
  const { t } = useTranslation()
  const talk = whatsApp === '' ? null : whatsAppLink(whatsApp, t('Hello! I would like to know more about the building management service.'))

  return (
    <>
      <Box component="header" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText' }}>
        <Container maxWidth="lg" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 2 }}>
          <Typography variant="heading" component="span">{t('Sindico')}</Typography>
          <Button href={panelAddress} variant="outlined" color="inherit">{t('Sign in')}</Button>
        </Container>
      </Box>

      <Box component="main">
        <Box component="section" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText', pb: { xs: 5, md: 8 }, pt: { xs: 3, md: 6 } }}>
          <Container maxWidth="lg" sx={{ display: 'grid', gap: { xs: 4, md: 6 }, gridTemplateColumns: { md: '1.1fr 0.9fr' }, alignItems: 'center' }}>
            <Stack spacing={2.5}>
              <Typography variant="display" component="h1" sx={{ typography: { md: 'hero' } }}>
                {t('Condominium management with every promise measured and in sight of everyone')}
              </Typography>
              <Typography variant="title" component="p" sx={{ fontWeight: 400, opacity: 0.9 }}>
                {t('A building management service in which the board and the residents follow, on their phone, the requests, the accounts and the obligations of the building.')}
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                {talk && <Button href={talk} variant="contained" size="large">{t('Talk on WhatsApp')}</Button>}
                <Button href={panelAddress} variant="outlined" color="inherit" size="large">{t('Sign in to the panel')}</Button>
              </Stack>
            </Stack>
            <Preview />
          </Container>
        </Box>

        <Section title={t('How it works')}>
          <Box component="ol" sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
            <Step number={1} title={t('The contract becomes commitments')}>
              {t('Response time for requests, a receipt for every expense, the obligations of the building up to date. The system measures each one, every month.')}
            </Step>
            <Step number={2} title={t('The resident talks through WhatsApp')}>
              {t('An assistant opens requests, delivers the notices and answers questions about the building, in the words of the resident. No app to install.')}
            </Step>
            <Step number={3} title={t('Everyone sees the result')}>
              {t('Each month a report shows each commitment and whether it was kept, ready to print for the meeting.')}
            </Step>
          </Box>
        </Section>

        <Section title={t('What the building follows on the phone')} tinted>
          <Box component="ul" sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' } }}>
            <Feature icon={MailOpenIcon} title={t('Requests with a deadline')}>
              {t('Each request has a clock to be answered, and the share answered on time is in sight of everyone.')}
            </Feature>
            <Feature icon={WalletIcon} title={t('Accounts with receipts')}>
              {t('Income and expenses of the month, with the receipt of each expense.')}
            </Feature>
            <Feature icon={ChecklistIcon} title={t('Obligations of the building')}>
              {t('Permit, reports, insurance and maintenance, with the due date and the proof of the last time.')}
            </Feature>
            <Feature icon={BellIcon} title={t('Notices and documents')}>
              {t('Notices reach the residents on WhatsApp, and the documents of the building stay in one place.')}
            </Feature>
            <Feature icon={CalendarIcon} title={t('Common areas and bookings')}>
              {t('Photos and rules of each area, and bookings with approval and a calendar.')}
            </Feature>
            <Feature icon={ChatBubbleIcon} title={t('Assistant on WhatsApp')}>
              {t('Answers about the building from its own documents, and the team sees what was left without an answer.')}
            </Feature>
          </Box>
        </Section>

        <Section title={t('What stays with the administrator')}>
          <Typography variant="title" component="p" sx={{ fontWeight: 400, maxWidth: '48rem' }}>
            {t('Bank slips, payroll and bookkeeping stay with the administrator of the building. The system records what was paid and received, and never moves money.')}
          </Typography>
        </Section>

        <Box component="section" sx={{ bgcolor: 'primary.soft', py: { xs: 5, md: 7 } }}>
          <Container maxWidth="lg">
            <Stack spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
              <Typography variant="headline" component="h2">{t('Want this in your building?')}</Typography>
              <Typography variant="title" component="p" sx={{ fontWeight: 400 }}>
                {t('Tell us how the building is and we show the panel working.')}
              </Typography>
              {talk && <Button href={talk} variant="contained" size="large">{t('Talk on WhatsApp')}</Button>}
            </Stack>
          </Container>
        </Box>
      </Box>

      <Box component="footer" sx={{ py: 3, borderTop: 1, borderColor: 'divider' }}>
        <Container maxWidth="lg" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', color: 'text.secondary' }}>
          <Typography variant="body2">{t('Sindico is a service by PampaDevs.')}</Typography>
          <Typography variant="body2">
            {t('Already a client?')}{' '}
            <Box component="a" href={panelAddress} sx={{ color: 'primary.main', fontWeight: 600 }}>{t('Sign in')}</Box>
          </Typography>
        </Container>
      </Box>
    </>
  )
}

/** A part of the page with its heading; tinted sets it apart from the one before. */
function Section({ title, tinted = false, children }: { title: string; tinted?: boolean; children: ReactElement }): ReactElement {
  return (
    <Box component="section" sx={{ py: { xs: 5, md: 7 }, bgcolor: tinted ? 'background.paper' : undefined }}>
      <Container maxWidth="lg">
        <Stack spacing={3}>
          <Typography variant="headline" component="h2">{title}</Typography>
          {children}
        </Stack>
      </Container>
    </Box>
  )
}

/** One step of how the service works, with its number. */
function Step({ number, title, children }: { number: number; title: string; children: string }): ReactElement {
  return (
    <Stack component="li" spacing={1}>
      <Box aria-hidden sx={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 999, bgcolor: 'primary.main', color: 'primary.contrastText', typography: 'title', fontWeight: 700 }}>
        {number}
      </Box>
      <Typography variant="title" component="h3" sx={{ fontWeight: 700 }}>{title}</Typography>
      <Typography color="text.secondary">{children}</Typography>
    </Stack>
  )
}

/** One thing the building follows, with its icon. */
function Feature({ icon: Icon, title, children }: { icon: ComponentType<SVGProps<SVGSVGElement>>; title: string; children: string }): ReactElement {
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2.5, borderRadius: 2 }}>
      <Stack spacing={1}>
        <Box sx={{ color: 'primary.main', width: 28, height: 28 }}><Icon width={28} height={28} aria-hidden /></Box>
        <Typography variant="title" component="h3" sx={{ fontWeight: 700 }}>{title}</Typography>
        <Typography color="text.secondary">{children}</Typography>
      </Stack>
    </Paper>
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
    <Stack spacing={1}>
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
      <Typography variant="caption" sx={{ opacity: 0.8 }}>{t('Example of the commitments screen, with made-up numbers.')}</Typography>
    </Stack>
  )
}
