import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Completion, type Obligation } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Page } from '../../components/design-system/page/Page'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { Split } from '../../components/design-system/split/Split'
import { FileLink } from '../../components/features/files/FileLink'
import { CancelForm } from '../../components/features/obligations/CancelForm'
import { NewObligation } from '../../components/features/obligations/NewObligation'
import { datesPath } from '../../components/features/obligations/PendingBand'
import { ProofForm } from '../../components/features/obligations/ProofForm'
import { RecordForm } from '../../components/features/obligations/RecordForm'
import { Fact } from '../../components/features/obligations/SlotDetail'
import { fullDate, relativeDay, todayISO } from '../../lib/dates'
import { reminderDate } from '../../lib/deadlines'
import { demandLabel, obligationCategoryLabel, recurrenceLabel, sourceLabel } from '../../lib/labels'

/** Where the deadline stands, in one line under its name. */
function Standing({ obligation }: { obligation: Obligation }): ReactElement {
  const { t } = useTranslation()
  const today = todayISO()
  const due = obligation.dueDate
  if (obligation.state === 'Closed') return <Typography sx={{ color: 'text.secondary' }}>{obligation.cancelReason ? t('Closed: it no longer applies') : t('Done and closed')}</Typography>
  if (!due) return <Typography sx={{ color: 'text.secondary' }}>{t('Without a date')}</Typography>
  if (obligation.state === 'Overdue')
    return <Typography sx={{ fontWeight: 600, color: 'error.main' }}>{t('It was due on {{date}}, {{when}}', { date: fullDate(due), when: relativeDay(due, today) })}</Typography>
  return <Typography sx={{ color: 'text.secondary' }}>{t('Due on {{date}}, {{when}}', { date: fullDate(due), when: relativeDay(due, today) })}</Typography>
}

/**
 * One line of the history: the day, whether it was on time, who did it and what was noted, with the proof at the end.
 * The team attaches the report to a record that was left without one, right under the line.
 */
function HistoryLine({ obligation, record, writes }: { obligation: Obligation; record: Completion; writes: boolean }): ReactElement {
  const { t } = useTranslation()
  const [attaching, setAttaching] = useState(false)
  const about = [record.onTime === null ? null : record.onTime ? t('On time') : t('After the due date'), record.company, record.note].filter(Boolean).join(' · ')
  return (
    <ListItem>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.25, width: '100%' }}>
        <Typography component="b" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{fullDate(record.doneOn)}</Typography>
        <Typography component="span" variant="body2" sx={{ flex: '1 1 160px', minWidth: 0, color: 'text.secondary', overflowWrap: 'anywhere' }}>{about}</Typography>
        {record.documentId
          ? <FileLink path={`/building/documents/${record.documentId}/file`}>{t('See proof')}</FileLink>
          : <Typography component="span" variant="body2" sx={{ color: 'warning.dark', fontWeight: 600 }}>{t('Report missing')}</Typography>}
        {!record.documentId && writes && !attaching && (
          <Link component="button" type="button" variant="body2" onClick={() => setAttaching(true)} sx={{ fontWeight: 600, textUnderlineOffset: 4 }}>{t('Attach the proof')}</Link>
        )}
        {!record.documentId && attaching && <Box sx={{ flexBasis: '100%', pt: 1 }}><ProofForm obligation={obligation} record={record} onCancel={() => setAttaching(false)} /></Box>}
      </Box>
    </ListItem>
  )
}

/**
 * One deadline on a screen of its own: how far the due date is, its note and every time it was done, with the e-mail
 * notice, the repetition, what asks for it and the category on the side. The team records it from here, even ahead of
 * the date, corrects what was written about it, attaches the report a record was left without, or closes it with a
 * reason.
 */
export function DeadlinePage(): ReactElement {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const obligations = useObligations()
  const obligation = obligations.data?.items.find((o) => o.id === id)
  const [action, setAction] = useState<'none' | 'record' | 'correct' | 'cancel'>('none')
  const today = todayISO()
  const back = { back: '/commitments', backLabel: t('Back to the deadlines') }

  if (obligations.isPending) return <Page><Skeleton rows={5} label={t('Loading the deadlines…')} /></Page>
  if (obligations.isError) return <Page><DetailHeader {...back} title={t('Deadline')} /><ErrorNote>{errorMessage(obligations.error)}</ErrorNote></Page>
  if (!obligation) return <Page><DetailHeader {...back} title={t('Deadline')} /><EmptyState>{t('This deadline was not found.')}</EmptyState></Page>

  const open = obligation.state !== 'Closed'
  const reminder = reminderDate(obligation)
  const demand = demandLabel(obligation)

  return (
    <Page>
      <DetailHeader {...back} title={obligation.title}><Standing obligation={obligation} /></DetailHeader>
      <Card>
        <Split asideWidth={280} aside={(
          <Stack component="dl" aria-label={t('About the deadline')} sx={{ m: 0, gap: 2, border: 0, borderStyle: 'solid', borderColor: 'divider', borderTopWidth: { xs: 1, lg: 0 }, borderLeftWidth: { xs: 0, lg: 1 }, pt: { xs: 2, lg: 0 }, pl: { lg: 2 } }}>
            {reminder && <Fact label={t('Notice by e-mail')}>{reminder <= today ? t('Sent on {{date}}', { date: fullDate(reminder) }) : t('On {{date}}, to the team', { date: fullDate(reminder) })}</Fact>}
            <Fact label={t('Repeats')}>{recurrenceLabel(obligation.recurrenceMonths)}</Fact>
            {obligation.source && <Fact label={t('Required by')}>{[sourceLabel(obligation.source), obligation.source === 'Practice' ? null : demand].filter(Boolean).join('\n')}</Fact>}
            <Fact label={t('Category')}>{obligationCategoryLabel(obligation.category)}</Fact>
          </Stack>
        )}>
          <Stack sx={{ gap: 2, minWidth: 0 }}>
            {obligation.notes && <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{obligation.notes}</Typography>}
            {obligation.cancelReason && <Typography sx={{ overflowWrap: 'anywhere' }}>{t('Reason: {{reason}}', { reason: obligation.cancelReason })}</Typography>}
            {writes && open && obligation.dueDate === null && <Box><Button variant="contained" to={datesPath}>{t('Tell the dates')}</Button></Box>}
            {writes && open && obligation.dueDate !== null && action === 'none' && (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                <Button variant={obligation.state === 'Ok' ? 'outlined' : 'contained'} onClick={() => setAction('record')}>{t('Record it')}</Button>
                <Button variant="outlined" onClick={() => setAction('correct')}>{t('Correct')}</Button>
                <Button variant="outlined" onClick={() => setAction('cancel')}>{t('It no longer applies')}</Button>
              </Box>
            )}
            {action === 'record' && <RecordForm obligation={obligation} onDone={() => setAction('none')} onCancel={() => setAction('none')} />}
            {action === 'correct' && <NewObligation correcting={obligation} onClose={() => setAction('none')} />}
            {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
            <Box component="section" aria-labelledby="deadline-history">
              <Typography id="deadline-history" component="h2" variant="title" sx={{ mb: 0.5 }}>{t('History')}</Typography>
              {obligation.completions.length === 0
                ? <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Nothing recorded yet.')}</Typography>
                : <List dividers aria-labelledby="deadline-history">{obligation.completions.map((record) => <HistoryLine key={record.id} obligation={obligation} record={record} writes={writes} />)}</List>}
            </Box>
          </Stack>
        </Split>
      </Card>
    </Page>
  )
}
