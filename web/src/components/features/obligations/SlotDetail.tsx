import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { Icon } from '../../design-system/icon/Icon'
import { Row } from '../../design-system/row/Row'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FileLink } from '../files/FileLink'
import { dayAndMonth, fullDate, relativeDay, todayISO } from '../../../lib/dates'
import { reminderDate, type Slot } from '../../../lib/deadlines'
import { demandLabel, recurrenceLabel } from '../../../lib/labels'
import { ProofForm } from './ProofForm'
import { RecordForm } from './RecordForm'

/** The address of the screen of one deadline. */
export const deadlinePath = (id: string): string => `/commitments/deadlines/${id}`

/** A label over its value, as every fact of the open date is shown. */
export function Fact({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }): ReactElement {
  return (
    <Box sx={{ minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
      <Typography component="dt" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{label}</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{children}</Typography>
    </Box>
  )
}

/** The facts of a part, two by two where they fit. */
export function Facts({ children }: { children: ReactNode }): ReactElement {
  return <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', columnGap: 2, rowGap: 1 }}>{children}</Box>
}

const partTitle = { fontWeight: 600, mb: 1 } as const

type SlotDetailProps = {
  obligation: Obligation
  slot: Slot
  /** Whether the person is of the team and records what was done. */
  writes: boolean
  /** Closes the date, where it was opened in the grid; a line of a list closes by itself. */
  onClose?: () => void
  /** Goes to the date before or after of the same deadline, on a wide screen. */
  onStep?: { previous: (() => void) | null; next: (() => void) | null }
}

/**
 * One date of a deadline, open right under it: this record, its report and what is known about the deadline. A date
 * still to do holds the form that records it; a planned one says where its date comes from.
 */
export function SlotDetail({ obligation, slot, writes, onClose, onStep }: SlotDetailProps): ReactElement {
  const { t } = useTranslation()
  const today = todayISO()
  const record = slot.completion
  const last = obligation.completions[0]
  const reminder = reminderDate(obligation)
  const demand = demandLabel(obligation)
  const open = obligation.state !== 'Closed' && obligation.dueDate !== null
  const heading = `slot-${obligation.id}-${slot.date}`

  const title = record
    ? t('Done on {{date}}', { date: dayAndMonth(record.doneOn, today) })
    : slot.state === 'planned'
    ? t('Planned for {{date}}', { date: dayAndMonth(slot.date, today) })
    : slot.state === 'overdue'
    ? t('It was due on {{date}}', { date: dayAndMonth(slot.date, today) })
    : t('Due on {{date}}', { date: dayAndMonth(slot.date, today) })

  return (
    <Box role="group" aria-labelledby={heading} sx={{ display: 'flex', flexDirection: 'column', gap: 2, borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.default', p: { xs: 1.5, md: 2 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        <Typography id={heading} component="h3" variant="title" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5, flex: 1, minWidth: 0 }}>
          {title}
          {record && record.onTime !== null && <StatusTag tone={record.onTime ? 'good' : 'bad'}>{record.onTime ? t('On time') : t('After the due date')}</StatusTag>}
          {slot.state === 'overdue' && <StatusTag tone="bad">{relativeDay(slot.date, today)}</StatusTag>}
          {slot.state === 'next' && <StatusTag tone={obligation.state === 'DueSoon' ? 'wait' : 'off'}>{relativeDay(slot.date, today)}</StatusTag>}
        </Typography>
        {onStep && (
          <>
            <Button variant="text" color="inherit" aria-label={t('Previous date of this deadline')} disabled={!onStep.previous} onClick={onStep.previous ?? undefined}><Icon name="Back" size={20} /></Button>
            <Button variant="text" color="inherit" aria-label={t('Next date of this deadline')} disabled={!onStep.next} onClick={onStep.next ?? undefined}><Icon name="Chevron" size={20} /></Button>
          </>
        )}
        {onClose && <Button variant="text" color="inherit" aria-label={t('Close')} onClick={onClose}><Icon name="Close" size={20} /></Button>}
      </Box>

      {record && (
        <Row spacing={2}>
          <Column md={6}>
            <Typography component="h4" variant="body2" sx={partTitle}>{t('This record')}</Typography>
            <Facts>
              {record.dueDate && <Fact label={t('It was due on')}>{fullDate(record.dueDate)}</Fact>}
              <Fact label={t('Company')}>{record.company || <Box component="span" sx={{ color: 'text.secondary' }}>{t('Not informed')}</Box>}</Fact>
              {record.recordedBy && <Fact label={t('Recorded by')}>{record.recordedBy}</Fact>}
              {record.note && <Fact label={t('Note')} wide>{record.note}</Fact>}
            </Facts>
          </Column>
          <Column md={6}>
            <Typography component="h4" variant="body2" sx={partTitle}>{t('Report')}</Typography>
            {record.documentId ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', px: 1.5, py: 1 }}>
                <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'text.secondary' }}><Icon name="Attachment" size={20} /></Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{record.fileName}</Typography>
                  <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{t('Also in Documents')}</Typography>
                </Box>
                <FileLink path={`/building/documents/${record.documentId}/file`}>{t('Open')}</FileLink>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.75 }}>
                <StatusTag tone="wait">{t('Report missing')}</StatusTag>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('The record stands without it.')}</Typography>
                {writes && <ProofForm obligation={obligation} record={record} />}
              </Box>
            )}
          </Column>
        </Row>
      )}
      {!record && slot.state === 'planned' && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('The date may change: it counts from the record before it, which is due on {{date}}.', { date: dayAndMonth(obligation.dueDate ?? slot.date, today) })}
        </Typography>
      )}
      {!record && slot.state !== 'planned' && writes && <RecordForm obligation={obligation} onDone={() => onClose?.()} />}

      <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, mb: 1 }}>
          <Typography component="h4" variant="body2" sx={{ fontWeight: 600 }}>{t('About the deadline')}</Typography>
          <Link component={RouterLink} to={deadlinePath(obligation.id)} variant="body2" sx={{ fontWeight: 600, textUnderlineOffset: 4 }}>{writes && open ? t('See the history and correct') : t('See the history')} ›</Link>
        </Box>
        <Facts>
          <Fact label={t('Repeats')}>{recurrenceLabel(obligation.recurrenceMonths)}</Fact>
          {!record && last && <Fact label={t('Last time')}>{fullDate(last.doneOn)}{!last.documentId && `, ${t('report missing')}`}</Fact>}
          {record && open && <Fact label={t('Next')}>{fullDate(obligation.dueDate!)}, {relativeDay(obligation.dueDate!, today)}</Fact>}
          {reminder && <Fact label={t('Notice by e-mail')}>{reminder <= today ? t('Sent on {{date}}', { date: fullDate(reminder) }) : t('On {{date}}', { date: fullDate(reminder) })}</Fact>}
          {demand && <Fact label={t('Required by')}>{demand}</Fact>}
          {obligation.notes && <Fact label={t('Note')} wide>{obligation.notes}</Fact>}
        </Facts>
      </Box>
    </Box>
  )
}
