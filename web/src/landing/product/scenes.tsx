import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { BookingFlow } from './BookingFlow'
import { CashFlow, CashFlowTable, LargestExpenses } from './CashFlow'
import { DrawnFile, DrawnLines, DrawnTitle, Phone, PhoneMessage, Sheet, SiteWindow, WindowBar } from './drawings'
import {
  buildingLines, cancelLines, commitmentLines, drawnBuildings, followerLines, obligationLines, pendingLines, requestLines, requestSteps,
  unansweredLines, type ProductFeatureId,
} from './features'

type SceneProps = { id: ProductFeatureId }

/** The drawing of a card. */
export function CardScene({ id }: SceneProps): ReactElement {
  const { t } = useTranslation()
  switch (id) {
    case 'conversations': return <ConversationStage />
    case 'accounts': return (
      <Sheet>
        <CashFlow />
        <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <DrawnTitle>{t('Largest expenses')}</DrawnTitle>
          <LargestExpenses count={3} />
        </Box>
      </Sheet>
    )
    case 'bookings': return <BookingFlow />
    case 'requests': return <Sheet><DrawnLines lines={requestLines().slice(1, 2)} /><RequestSteps /></Sheet>
    case 'deadlines': return <Sheet><DrawnTitle>{t('Obligations of the building')}</DrawnTitle><DrawnLines lines={obligationLines()} /></Sheet>
    case 'report': return <Sheet><ReportHead /><Commitments /></Sheet>
    case 'portfolio': return <Sheet><Buildings /><DrawnTitle>{t('Today in the building')}</DrawnTitle><DrawnLines lines={pendingLines()} /></Sheet>
  }
}

/** The large drawing of the window of a card. */
export function WindowScene({ id }: SceneProps): ReactElement {
  const { t } = useTranslation()
  switch (id) {
    case 'conversations': return <Phone><Conversation /></Phone>
    case 'accounts': return <SiteWindow name={t('Accounts')}><CashFlow height={210} /><CashFlowTable /></SiteWindow>
    case 'bookings': return <BookingFlow />
    case 'requests': return (
      <SiteWindow name={t('Request {{number}}', { number: 1042 })}><DrawnLines lines={requestLines().slice(1, 2)} /><RequestSteps /></SiteWindow>
    )
    case 'deadlines': return <SiteWindow name={t('Obligations of the building')}><DrawnLines lines={obligationLines()} /></SiteWindow>
    case 'report': return <SiteWindow name={t('November report')}><ReportHead /><Commitments /></SiteWindow>
    case 'portfolio': return (
      <SiteWindow name={t('Panel')}><Buildings /><DrawnTitle>{t('Today in the building')}</DrawnTitle><DrawnLines lines={pendingLines()} /></SiteWindow>
    )
  }
}

/** The small drawing of the window of a card. */
export function DetailScene({ id }: SceneProps): ReactElement {
  const { t } = useTranslation()
  switch (id) {
    case 'conversations': return <><DrawnTitle>{t('What it does not know reaches the team')}</DrawnTitle><DrawnLines lines={unansweredLines()} /></>
    case 'accounts': return <><DrawnTitle>{t('Where the money went in November')}</DrawnTitle><LargestExpenses /></>
    case 'bookings': return <><DrawnTitle>{t('Changed your mind?')}</DrawnTitle><DrawnLines lines={cancelLines()} /></>
    case 'requests': return <><DrawnTitle>{t('Requests of the building')}</DrawnTitle><DrawnLines lines={requestLines()} /></>
    case 'deadlines': return (
      <>
        <DrawnTitle>{t('Latest refill of the fire extinguishers')}</DrawnTitle>
        <DrawnFile name={`${t('Refill of the fire extinguishers')}.pdf`} />
        <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 1.25 }}>{t('Kept with the date and time it was sent.')}</Typography>
      </>
    )
    case 'report': return <><DrawnTitle>{t('Who follows it')}</DrawnTitle><DrawnLines lines={followerLines()} /></>
    case 'portfolio': return <><DrawnTitle>{t('Buildings of the portfolio')}</DrawnTitle><DrawnLines lines={buildingLines()} /></>
  }
}

/** A question answered from the house rules, with the document in the end. */
function Conversation(): ReactElement {
  const { t } = useTranslation()
  return (
    <>
      <PhoneMessage from="resident" time="18:03">{t('Can I have work done on Saturday?')}</PhoneMessage>
      <PhoneMessage from="assistant" time="18:03">{t('By the internal rules, work is allowed on Saturdays from 9 to 12.')}</PhoneMessage>
      <PhoneMessage from="resident" time="18:04">{t('internal rules document')}</PhoneMessage>
      <PhoneMessage from="assistant" time="18:04" file={`${t('Internal rules')}.pdf`}>{t('Here is the document: Internal rules')}</PhoneMessage>
    </>
  )
}

/** The phone of the resident in front of the panel of the team, which shows the same conversation. */
function ConversationStage(): ReactElement {
  const { t } = useTranslation()
  const people = [{ name: 'Ana Souza', time: '18:03' }, { name: 'Bruno Lima', time: '17:40' }, { name: 'Carla Dias', time: '16:22' }]
  const summary = [[t('Messages'), '4'], [t('First one'), '18:03'], [t('Files'), '1']] as const
  return (
    <Box sx={{ position: 'relative', display: 'grid', gap: 3, justifyItems: 'center', minHeight: { md: 540 } }}>
      <Box sx={{ position: { md: 'absolute' }, left: 0, bottom: 0, zIndex: 1 }}><Phone><Conversation /></Phone></Box>
      <Box sx={{
        position: { md: 'absolute' }, top: 24, bottom: -40, left: 300, right: -40, width: { xs: '100%', md: 'auto' }, overflow: 'hidden',
        display: 'flex', flexDirection: 'column', pl: { md: 0.75 }, border: 1, borderColor: 'divider', borderRadius: 1.5,
        bgcolor: 'color-mix(in srgb, var(--mui-palette-background-paper) 52%, transparent)', backdropFilter: 'blur(16px)',
      }}>
        <WindowBar name="gestaointeligente.pampadevs.com/app" />
        <Box sx={{ flex: 1, bgcolor: 'background.paper' }}>
          <Typography variant="title" component="p" sx={{ px: 2.25, py: 1.75, borderBottom: 1, borderColor: 'divider' }}>{t('Jacaranda Building')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { lg: '234px 250px' }, height: '100%' }}>
            <Box sx={{ px: 2.25, py: 3 }}>
              <DrawnTitle>{t('Conversations of today')}</DrawnTitle>
              <Box component="ul" role="list" sx={{ border: 1, borderColor: 'divider', borderRadius: 1, '& > li + li': { borderTop: 1, borderColor: 'divider' } }}>
                {people.map(({ name, time }, index) => (
                  <Box component="li" key={name} sx={{ px: 1.5, py: 1.5 }}>
                    <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <Typography variant="body2" sx={{ fontWeight: index === 0 ? 600 : 400 }}>{name}</Typography>
                      <Typography variant="caption" color="text.secondary">{time}</Typography>
                    </Stack>
                    {index === 0 && <Typography variant="caption" component="p" color="text.secondary">{t('Answered from the house rules')}</Typography>}
                  </Box>
                ))}
              </Box>
            </Box>
            <Box sx={{ display: { xs: 'none', lg: 'block' }, borderLeft: 1, borderColor: 'divider', pl: 2.5, pt: 3 }}>
              <DrawnTitle>{t('Summary')}</DrawnTitle>
              <DrawnFile name={t('Internal rules')} />
              <Box component="dl" sx={{ mt: 2 }}>
                {summary.map(([name, value]) => (
                  <Box key={name} sx={{ display: 'grid', gridTemplateColumns: '96px 1fr', py: 1 }}>
                    <Typography component="dt" variant="body2" color="text.secondary">{name}</Typography>
                    <Typography component="dd" variant="body2" sx={{ fontWeight: 600 }}>{value}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

/** What happened to a request, as a line with a mark for each step. */
function RequestSteps(): ReactElement {
  return (
    <Stack component="ol" role="list" spacing={1.5} sx={{ mt: 1.75, pt: 1.75, borderTop: 1, borderColor: 'divider' }}>
      {requestSteps().map(({ name, when }) => (
        <Box component="li" key={name} sx={{ display: 'grid', gridTemplateColumns: '12px 1fr', gap: 1.25 }}>
          <Box aria-hidden sx={{ width: 10, height: 10, mt: 0.75, borderRadius: 999, ...(when ? { bgcolor: 'success.main' } : { border: 2, borderColor: 'warning.main' }) }} />
          <Box>
            <Typography variant="body2">{name}</Typography>
            {when && <Typography variant="caption" component="p" color="text.secondary">{when}</Typography>}
          </Box>
        </Box>
      ))}
    </Stack>
  )
}

/** Where the brand of the company goes on the report. */
function ReportHead(): ReactElement {
  const { t } = useTranslation()
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', pb: 1.5, borderBottom: 1, borderColor: 'divider' }}>
      <Box sx={{ display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 1, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
        <Icon name="Building" size={18} />
      </Box>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>{t('Your logo here')}</Typography>
    </Stack>
  )
}

/** How many commitments were kept in the month, and each one with what happened. */
function Commitments(): ReactElement {
  const { t } = useTranslation()
  const lines = commitmentLines()
  return (
    <Box sx={{ mt: 1.5 }}>
      <DrawnTitle>{t('{{kept}} of {{count}} promises kept in the month.', { kept: lines.filter(({ tone }) => tone === 'good').length, count: lines.length })}</DrawnTitle>
      <DrawnLines lines={lines} />
    </Box>
  )
}

/** The menu that switches buildings, with the first one open. */
function Buildings(): ReactElement {
  return (
    <Box component="ul" role="list" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, p: 1, mb: 2, borderRadius: 1, bgcolor: 'background.raised' }}>
      {drawnBuildings().map((name, index) => (
        <Typography key={name} component="li" variant="caption" sx={{
          px: 1.25, py: 0.75, borderRadius: 1, ...(index === 0 ? { bgcolor: 'primary.soft', color: 'primary.dark', fontWeight: 600 } : { color: 'text.secondary' }),
        }}>
          {name}
        </Typography>
      ))}
    </Box>
  )
}
