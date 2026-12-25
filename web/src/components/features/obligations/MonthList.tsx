import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ListGroup } from '../../design-system/list-group/ListGroup'
import { ListRow } from '../../design-system/list-row/ListRow'
import { StepNav } from '../../design-system/step-nav/StepNav'
import { monthName, relativeDay, shiftMonth, shortMonth, todayISO } from '../../../lib/dates'
import { monthGroups, yearRange, type DeadlineSlot } from '../../../lib/deadlines'
import { recurrenceLabel } from '../../../lib/labels'
import { SlotDetail } from './SlotDetail'

type MonthListProps = {
  obligations: Obligation[]
  writes: boolean
  /** The month shown, as yyyy-mm. */
  month: string
  onMonth: (month: string) => void
}

/**
 * The deadlines month by month, for a phone, where twelve months do not fit: one card with what is overdue, what is
 * to do, the records that miss the report and what was done. Touching a line opens the date right there; nothing is
 * recorded by the touch alone.
 */
export function MonthList({ obligations, writes, month, onMonth }: MonthListProps): ReactElement {
  const { t } = useTranslation()
  const today = todayISO()
  const current = today.slice(0, 7)
  const range = yearRange(obligations, today)
  const groups = monthGroups(obligations, month, today)
  const empty = groups.overdue.length + groups.todo.length + groups.missingProof.length + groups.done.length === 0

  const row = (slot: DeadlineSlot, showsMissing = false) => {
    const o = slot.obligation
    const detail = [
      recurrenceLabel(o.recurrenceMonths),
      slot.state === 'next' && relativeDay(slot.date, today),
      slot.state === 'planned' && t('planned'),
      showsMissing && slot.state === 'noProof' && t('report missing'),
    ].filter(Boolean).join(' · ')
    return (
      <ListRow key={`${o.id}-${slot.completion?.id ?? slot.date}`} title={o.title} detail={detail}
        alert={slot.state === 'overdue' ? t('overdue {{when}}', { when: relativeDay(slot.date, today) }) : undefined}
        start={{ day: String(Number(slot.date.slice(8))), month: shortMonth(slot.date) }}>
        <SlotDetail obligation={o} slot={slot} writes={writes} />
      </ListRow>
    )
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <StepNav fill label={t('Month')} value={monthName(month)}
        previous={{ label: t('Previous month'), disabled: month <= `${range.first}-01`, onClick: () => onMonth(shiftMonth(month, -1)) }}
        next={{ label: t('Next month'), disabled: month >= `${range.last}-12`, onClick: () => onMonth(shiftMonth(month, 1)) }} />
      {month !== current && (
        <Link component="button" type="button" variant="body2" onClick={() => onMonth(current)} sx={{ alignSelf: 'flex-start', fontWeight: 600, textUnderlineOffset: 4 }}>
          {t('Back to this month')}
        </Link>
      )}
      {empty ? <EmptyState>{t('No deadline in this month.')}</EmptyState> : (
        <Card>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {groups.overdue.length > 0 && <ListGroup name={t('Behind schedule')} count={groups.overdue.length}>{groups.overdue.map((slot) => row(slot))}</ListGroup>}
            {groups.todo.length > 0 && <ListGroup name={t('To do')} count={groups.todo.length}>{groups.todo.map((slot) => row(slot))}</ListGroup>}
            {groups.missingProof.length > 0 && <ListGroup name={t('Report missing')} count={groups.missingProof.length}>{groups.missingProof.map((slot) => row(slot))}</ListGroup>}
            {groups.done.length > 0 && <ListGroup name={t('Already done')} count={groups.done.length}>{groups.done.map((slot) => row(slot, true))}</ListGroup>}
          </Box>
        </Card>
      )}
    </Box>
  )
}
