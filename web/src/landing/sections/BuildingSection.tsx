import Box from '@mui/material/Box'
import { keyframes, ThemeProvider } from '@mui/material/styles'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { theme } from '../../theme/theme'
import { assistantTasks } from '../content'
import { CashFlow, LargestExpenses } from '../product/CashFlow'
import { DrawnTitle, Phone, PhoneMessage, Sheet } from '../product/drawings'
import { CardScene } from '../product/scenes'
import { comesIn, lightsUp, moving } from '../turns'
import { LandingSection } from './LandingSection'
import { WaveCard, WaveCards } from './WaveCard'

const units = 132
const paid = 118

/** What the product does for one condominium, as cards with a drawing. */
export function BuildingSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="product" title={t('The resident writes. The building answers.')} aside={t('And everyone sees where the money went and what was done.')}>
      <WaveCards>
        <WaveCard wide wave="conversations" id="assistant" title={t('One conversation solves rule, document, booking and repair.')} text={t('On the WhatsApp the resident already uses, at any hour.')}>
          <Talk />
        </WaveCard>
        <WaveCard wave="requests" title={t('The broken gate gets a number and a deadline.')} text={t('And the resident is told when the team answers.')}>
          <CardScene id="requests" />
        </WaveCard>
        <WaveCard wave="report" title={t('Everyone sees how many paid. No neighbour sees who is late.')}>
          <PaidUnits />
        </WaveCard>
        <WaveCard wide wave="accounts" id="accounts" title={t('Open accounts, without waiting for the assembly.')} text={t('Point at a month to see what came in and what went out.')}>
          <Box id="landing-accounts"><AccountsScene /></Box>
        </WaveCard>
      </WaveCards>
    </LandingSection>
  )
}

/** The phone of a resident beside what the assistant does, lit one after the other. */
function Talk(): ReactElement {
  const { t } = useTranslation()
  const tasks = assistantTasks()
  return (
    <Box sx={{ display: 'grid', gap: 3, alignItems: 'center', justifyItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'auto minmax(0, 1fr)' } }}>
      <Phone>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><PhoneMessage from="resident" time="18:03">{t('Can I have work done on Saturday?')}</PhoneMessage></Box>
        <Box sx={comesIn(0, 4, 0.6)}><PhoneMessage from="assistant" time="18:03">{t('By the internal rules, work is allowed on Saturdays from 9 to 12.')}</PhoneMessage></Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', ...comesIn(1, 4) }}><PhoneMessage from="resident" time="18:04">{t('internal rules document')}</PhoneMessage></Box>
        <Box sx={comesIn(1, 4, 0.8)}><PhoneMessage from="assistant" time="18:04" file={`${t('Internal rules')}.pdf`}>{t('Here is the document: Internal rules')}</PhoneMessage></Box>
      </Phone>
      <Stack component="ul" role="list" spacing={1.5} sx={{ width: '100%' }}>
        {tasks.map(({ icon, title, text }, turn) => (
          <Box key={title} component="li" sx={{ display: 'grid', gridTemplateColumns: '40px 1fr', gap: 1.5, p: 1.5, borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', ...lightsUp(turn, tasks.length) }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 1, bgcolor: 'primary.main', color: 'primary.contrastText' }}><Icon name={icon} size={20} /></Box>
            <Box>
              <Typography variant="title" component="h4">{title}</Typography>
              <Typography variant="caption" component="p" color="text.secondary">{text}</Typography>
            </Box>
          </Box>
        ))}
      </Stack>
    </Box>
  )
}

const beat = keyframes({ 'from, to': { opacity: 1 }, '50%': { opacity: 0.45 } })

/** The units of the building as dots with no name: how many paid, never which. */
function PaidUnits(): ReactElement {
  const { t } = useTranslation()
  return (
    <Sheet>
      <Typography variant="hero" component="p" sx={{ fontWeight: 500 }}>{t('{{paid}} of {{units}}', { paid, units })}</Typography>
      <Typography color="text.secondary">{t('units paid in November')}</Typography>
      <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: 0.75, my: 2 }}>
        {Array.from({ length: units }, (_, index) => (
          <Box key={index} sx={{ aspectRatio: '1', borderRadius: 999, bgcolor: index < paid ? 'primary.main' : 'idle', ...(index < paid && moving(`${beat} 4s ${((index % 12) + Math.floor(index / 12)) * 0.12}s ease-in-out infinite`)) }} />
        ))}
      </Box>
      <Typography variant="caption" component="p" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}><Icon name="Shield" size={20} />{t('Which unit, only who records the accounts sees.')}</Typography>
    </Sheet>
  )
}

/** The money of the building. Hydrated on its own, so pointing at a month shows its amounts. */
export function AccountsScene(): ReactElement {
  const { t } = useTranslation()
  return (
    <ThemeProvider theme={theme} colorSchemeNode={null} storageManager={null} disableStyleSheetGeneration>
      <Box sx={{ display: 'grid', gap: 2, alignItems: 'end', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1.5fr) minmax(0, 1fr)' } }}>
        <Sheet><CashFlow height={210} /></Sheet>
        <Sheet><DrawnTitle>{t('Where the money went in November')}</DrawnTitle><LargestExpenses /></Sheet>
      </Box>
    </ThemeProvider>
  )
}
