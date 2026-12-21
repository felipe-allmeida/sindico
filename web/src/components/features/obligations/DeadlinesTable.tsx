import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { Fragment, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FileLink } from '../files/FileLink'
import { fullDate } from '../../../lib/dates'
import { needsRenewal, obligationCategoryLabel, obligationLabel, obligationTone, recurrenceLabel, sourceLabel } from '../../../lib/labels'
import { CancelForm } from './CancelForm'
import { DoneForm } from './DoneForm'

/** The head of the table: small capitals on the raised colour. */
const headSx = {
  '& th': { typography: 'caption', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', bgcolor: 'background.raised', whiteSpace: 'nowrap' },
} as const

const dateSx = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const

type DeadlinesTableProps = {
  obligations: Obligation[]
  writes: boolean
}

/** The open deadlines of the building in a table, for a wide screen, the nearest first; the team records each renewal under its line. */
export function DeadlinesTable({ obligations, writes }: DeadlinesTableProps): ReactElement {
  const { t } = useTranslation()
  const columns = writes ? 6 : 5

  return (
    <Card>
      <TableContainer>
        <Table size="small" aria-label={t('Building deadlines')}>
          <TableHead sx={headSx}>
            <TableRow>
              <TableCell scope="col">{t('Deadline')}</TableCell>
              <TableCell scope="col">{t('Repeats')}</TableCell>
              <TableCell scope="col">{t('Last time')}</TableCell>
              <TableCell scope="col">{t('Due date')}</TableCell>
              <TableCell scope="col">{t('Situation')}</TableCell>
              {writes && <TableCell scope="col"><Box component="span" sx={visuallyHidden}>{t('Actions')}</Box></TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {obligations.map((o) => <DeadlineRow key={o.id} obligation={o} writes={writes} columns={columns} />)}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  )
}

type DeadlineRowProps = {
  obligation: Obligation
  writes: boolean
  columns: number
}

function DeadlineRow({ obligation, writes, columns }: DeadlineRowProps): ReactElement {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'done' | 'cancel'>('none')
  const last = obligation.completions[0]

  return (
    <Fragment>
      <TableRow>
        <TableCell component="th" scope="row">
          <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{obligation.title}</Box>
          <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
            {[obligation.source && sourceLabel(obligation.source), obligationCategoryLabel(obligation.category), obligation.basis].filter(Boolean).join(' · ')}
          </Typography>
          {obligation.notes && <Typography component="span" variant="caption" sx={{ display: 'block', whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{obligation.notes}</Typography>}
        </TableCell>
        <TableCell>{recurrenceLabel(obligation.recurrenceMonths)}</TableCell>
        <TableCell sx={dateSx}>
          {last ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              <span>{fullDate(last.doneOn)}</span>
              {last.documentId && <FileLink path={`/building/documents/${last.documentId}/file`}>{t('See proof')}</FileLink>}
            </Box>
          ) : '—'}
        </TableCell>
        <TableCell sx={dateSx}>{obligation.dueDate ? fullDate(obligation.dueDate) : '—'}</TableCell>
        <TableCell><StatusTag tone={obligationTone(obligation.state)}>{obligation.state === 'Ok' ? t('Up to date') : obligationLabel(obligation)}</StatusTag></TableCell>
        {writes && (
          <TableCell align="right">
            {action === 'none' && (
              <Box sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 1.5 }}>
                {needsRenewal(obligation) && (
                  <Button variant="outlined" color="inherit" onClick={() => setAction('done')}>
                    {obligation.recurrenceMonths > 0 ? t('Record the renewal') : t('Mark as done')}
                  </Button>
                )}
                <Link component="button" type="button" onClick={() => setAction('cancel')} sx={{ typography: 'body2', color: 'text.secondary', textUnderlineOffset: 4, whiteSpace: 'nowrap' }}>
                  {t('It no longer applies')}
                </Link>
              </Box>
            )}
          </TableCell>
        )}
      </TableRow>
      {action !== 'none' && (
        <TableRow>
          <TableCell colSpan={columns} sx={{ bgcolor: 'background.default' }}>
            {action === 'done' && <DoneForm obligation={obligation} onClose={() => setAction('none')} />}
            {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  )
}
