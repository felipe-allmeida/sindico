import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { condoRoles } from '../content'
import { Person, type PersonLook } from '../Person'
import { DrawnFile, DrawnLines, Sheet } from '../product/drawings'
import { commitmentLines, type DrawnLine } from '../product/features'
import { comesIn } from '../turns'
import { LandingSection } from './LandingSection'
import { WaveCard, WaveCards } from './WaveCard'

/** The people who look after a building, each drawn with what reaches their hands. */
export function RolesSection(): ReactElement {
  const { t } = useTranslation()
  const [manager, board, administration] = condoRoles()
  return (
    <LandingSection id="for-whom" title={t('Who looks after the building gets time back.')} aside={t('Each one sees what matters to them, on the phone.')}>
      <WaveCards>
        <WaveCard wave="bookings" label={manager!.title} title={t('Your phone goes back to being yours.')} text={manager!.text}>
          <Portrait look={{ shirt: 'violet', skin: 8, hair: 'short', beard: true }}><Notifications /></Portrait>
        </WaveCard>
        <WaveCard wave="deadlines" label={board!.title} title={t('The whole month in sight, without asking.')} text={t('What was agreed, measured by the system and open on the phone.')}>
          <Portrait look={{ shirt: 'cyan', skin: 62, hair: 'curly' }}><Appearing lines={commitmentLines()} /></Portrait>
        </WaveCard>
        <WaveCard wave="condos" label={administration!.title} title={t('The statement becomes the accounts, without typing.')} text={t('The system reads the file of the administrator, and a person checks before it goes out.')}>
          <Portrait look={{ shirt: 'blue', skin: 26, hair: 'grey', jacket: true }}>
            <Sheet>
              <DrawnFile name={`${t('statement-november')}.xlsx`} />
              <Box aria-hidden sx={{ display: 'grid', placeItems: 'center', py: 1, color: 'primary.main', '& svg': { rotate: '90deg' } }}><Icon name="Chevron" size={24} /></Box>
              <Box sx={comesIn(0, 2)}><DrawnLines lines={[
                { name: t('Elevator maintenance'), status: t('With receipt'), tone: 'good' },
                { name: t('Electricity bill'), detail: t('It came in twice'), status: t('Check'), tone: 'wait' },
              ]} /></Box>
            </Sheet>
          </Portrait>
        </WaveCard>
      </WaveCards>
    </LandingSection>
  )
}

/** A person at the bottom of the card, with a sheet over the phone in the hand. */
function Portrait({ look, children }: { look: PersonLook; children: ReactNode }): ReactElement {
  return (
    <Box>
      <Box sx={{ position: 'relative', zIndex: 1 }}>{children}</Box>
      <Box aria-hidden sx={{ display: 'grid', justifyItems: 'center', mt: 2, mb: { xs: -2.5, md: -4.25 } }}><Person look={look} phone /></Box>
    </Box>
  )
}

/** Messages that no longer reach the manager, and the one that does. */
function Notifications(): ReactElement {
  const { t } = useTranslation()
  return (
    <Stack component="ul" role="list" spacing={1}>
      {[t('What are the pool hours?'), t('Send me the minutes of the assembly')].map((ask, turn) => (
        <Box key={ask} component="li" sx={{ px: 1.5, py: 1.25, border: 1, borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', ...comesIn(turn, 3) }}>
          <Typography variant="body2" color="text.secondary" sx={{ textDecoration: 'line-through' }}>{ask}</Typography>
          <Typography variant="caption" component="p" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'success.main', fontWeight: 600 }}><Icon name="Check" size={16} />{t('The assistant answered')}</Typography>
        </Box>
      ))}
      <Box component="li" sx={{ px: 1.5, py: 1.25, border: 2, borderColor: 'primary.main', borderRadius: 1.5, bgcolor: 'background.paper', ...comesIn(2, 3) }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('There is a leak in the 5th floor hallway')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'primary.main', fontWeight: 600 }}>{t('This one needs you')}</Typography>
      </Box>
    </Stack>
  )
}

/** Lines of a drawn screen that come one after the other. */
function Appearing({ lines }: { lines: DrawnLine[] }): ReactElement {
  return (
    <Sheet>
      <Stack spacing={1.25}>{lines.map((line, turn) => <Box key={line.name} sx={comesIn(turn, lines.length)}><DrawnLines lines={[line]} /></Box>)}</Stack>
    </Sheet>
  )
}
