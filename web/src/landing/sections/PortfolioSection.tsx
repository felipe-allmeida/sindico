import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../../components/design-system/icon/Icon'
import type { AccentName } from '../../theme/theme'
import { DrawnLines, DrawnTitle, PhoneMessage, Sheet, WhatsAppMark } from '../product/drawings'
import { commitmentLines, drawnBuildings } from '../product/features'
import { comesIn, lightsUp, moving } from '../turns'
import { LandingSection } from './LandingSection'
import { PanelTour } from './PanelTour'
import { WaveCard, WaveCards } from './WaveCard'

/** What the product does for who runs many buildings, as cards with a drawing. */
export function PortfolioSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="product" title={t('Each building with its own rules. Your team with one routine.')}
      aside={t('The assistant takes the questions that repeat, and people take what needs people.')}>
      <WaveCards>
        <WaveCard wide wave="conversations" title={t('The same question, the right answer in each building.')}
          text={t('Each WhatsApp answers only from the convention and the rules of its own building.')}>
          <SameQuestion />
        </WaveCard>
        <WaveCard wave="requests" title={t('What it does not know, it does not make up.')} text={t('It offers to open a request, and your team answers.')}>
          <Unknown />
        </WaveCard>
        <WaveCard wave="report" title={t('The report goes out with your brand.')} text={t('The relationship with the condominium stays yours.')}>
          <BrandedReport />
        </WaveCard>
        <WaveCard wide wave="portfolio" id="panel-tour" title={t('Three buildings, one login.')} text={t('Try it: switch the building and the screen.')}>
          <Box id="landing-panel-tour"><PanelTour /></Box>
        </WaveCard>
      </WaveCards>
    </LandingSection>
  )
}

/** One question, answered by three buildings, each by its own rules. */
function SameQuestion(): ReactElement {
  const { t } = useTranslation()
  const answers = [t('Yes, from 9 to 12.'), t('No. Work only from Monday to Friday.'), t('Yes, from 8 to 14, without a drill.')]
  return (
    <Stack spacing={0} sx={{ alignItems: 'center' }}>
      <Typography variant="heading" component="p" sx={{ px: 2.5, py: 1.5, borderRadius: 2, borderBottomRightRadius: 0, bgcolor: 'primary.main', color: 'primary.contrastText' }}>{t('Can I have work done on Saturday?')}</Typography>
      <Box aria-hidden sx={{ width: 2, height: 24, bgcolor: 'primary.main' }} />
      <Box component="ul" role="list" sx={{
        width: '100%', display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'repeat(3, minmax(0, 1fr))' }, pt: { sm: 3 }, position: 'relative',
        '&::before': { content: '""', display: { xs: 'none', sm: 'block' }, position: 'absolute', top: 0, left: '16.6%', right: '16.6%', height: 24, border: 2, borderBottom: 0, borderColor: 'primary.main', borderTopLeftRadius: 8, borderTopRightRadius: 8 },
      }}>
        {drawnBuildings().map((name, turn) => (
          <Box key={name} component="li" sx={{ p: 2, borderRadius: 1.5, bgcolor: 'background.paper', border: 1, borderColor: 'divider', ...lightsUp(turn, 3) }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}><WhatsAppMark /><Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography></Stack>
            <Typography variant="title" component="p" sx={{ minHeight: { sm: '3.9em' }, px: 1.5, py: 1.25, borderRadius: 1.5, borderTopLeftRadius: 0, bgcolor: 'background.raised', ...comesIn(turn, 3, 0.5) }}>{answers[turn]}</Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  )
}

/** A question the documents do not answer, on its way to the team. */
function Unknown(): ReactElement {
  const { t } = useTranslation()
  return (
    <Sheet>
      <Stack spacing={1}>
        <PhoneMessage from="resident" time="21:30">{t('Can I put an air conditioner on the facade?')}</PhoneMessage>
        <Box sx={{ alignSelf: 'flex-start', ...comesIn(0, 2, 0.6) }}>
          <PhoneMessage from="assistant" time="21:30">{t('I did not find that in what the building registered. If you need it, tell me and I open a request for the team.')}</PhoneMessage>
        </Box>
        <Box sx={{ mt: 1, p: 1.5, borderRadius: 1.5, border: 2, borderColor: 'primary.main', ...comesIn(1, 2) }}>
          <DrawnLines lines={[{ name: t('Air conditioner on the facade'), detail: t('Protocol {{number}}', { number: 1057 }), status: t('For the team'), tone: 'wait' }]} />
        </Box>
      </Stack>
    </Sheet>
  )
}

const brand = keyframes({ from: { opacity: 0, transform: 'rotate(-14deg) scale(1.5)' }, '5%, 32%': { opacity: 1, transform: 'none' }, '35%, to': { opacity: 0, transform: 'none' } })

/** The report of the month, whose logo changes from one company to the next. */
function BrandedReport(): ReactElement {
  const { t } = useTranslation()
  const logos: { icon: IconName; accent: AccentName }[] = [{ icon: 'Building', accent: 'blue' }, { icon: 'Star', accent: 'orange' }, { icon: 'Shield', accent: 'cyan' }]
  return (
    <Sheet>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', pb: 2, mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Box aria-hidden sx={{ display: 'grid', flex: 'none' }}>
          {logos.map(({ icon, accent }, index) => (
            <Box key={icon} sx={{
              gridArea: '1 / 1', display: 'grid', placeItems: 'center', width: 52, height: 52, borderRadius: 1.5, bgcolor: `accent.${accent}.main`, color: 'common.white',
              opacity: index === 0 ? 1 : 0, ...moving(`${brand} 9s ${index * 3 - 9}s ease-out infinite`),
            }}><Icon name={icon} size={28} /></Box>
          ))}
        </Box>
        <Box>
          <Typography variant="title" component="p">{t('Your logo here')}</Typography>
          <Typography variant="caption" component="p" color="text.secondary">{t('November report')}</Typography>
        </Box>
      </Stack>
      <DrawnTitle>{t('What was agreed, measured')}</DrawnTitle>
      <DrawnLines lines={commitmentLines()} />
    </Sheet>
  )
}
