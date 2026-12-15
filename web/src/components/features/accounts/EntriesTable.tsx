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
import { useAttachReceipt } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Entry } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { acceptedFiles } from '../files/FileField'
import { FileLink } from '../files/FileLink'
import { shortDate } from '../../../lib/dates'
import { accountLabel, entryCategoryLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { amountSx, headSx } from './tableSx'
import { VoidForm } from './VoidForm'

/** A cancelled entry stays in the table, crossed out and faded. */
const voidedSx = { textDecoration: 'line-through', opacity: 0.6 } as const

type EntriesTableProps = {
  entries: Entry[]
  writes: boolean
  /** Whether the building has parts, so each entry says which account it belongs to. */
  parts: boolean
  /** The entries something departs from the usual in, still to check. */
  toCheck: ReadonlySet<string>
}

/** The entries of a month in a table, for a wide screen; who records the accounts attaches receipts and cancels here. */
export function EntriesTable({ entries, writes, parts, toCheck }: EntriesTableProps): ReactElement {
  const { t } = useTranslation()
  const columns = 5 + (parts ? 1 : 0) + (writes ? 1 : 0)

  return (
    <Card>
      <TableContainer>
        <Table size="small" aria-label={t('Entries')}>
          <TableHead sx={headSx}>
            <TableRow>
              <TableCell scope="col">{t('Date')}</TableCell>
              <TableCell scope="col">{t('Description')}</TableCell>
              <TableCell scope="col">{t('Category')}</TableCell>
              {parts && <TableCell scope="col">{t('Account')}</TableCell>}
              <TableCell scope="col">{t('Receipt')}</TableCell>
              <TableCell scope="col" align="right">{t('Amount')}</TableCell>
              {writes && <TableCell scope="col"><Box component="span" sx={visuallyHidden}>{t('Actions')}</Box></TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {entries.map((entry) => <EntryTableRow key={entry.id} entry={entry} writes={writes} parts={parts} columns={columns} checking={toCheck.has(entry.id)} />)}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  )
}

type EntryTableRowProps = {
  entry: Entry
  writes: boolean
  parts: boolean
  columns: number
  checking: boolean
}

function EntryTableRow({ entry, writes, parts, columns, checking }: EntryTableRowProps): ReactElement {
  const { t } = useTranslation()
  const [voiding, setVoiding] = useState(false)
  const attach = useAttachReceipt()
  const expense = entry.kind === 'Expense'
  const inputId = `receipt-${entry.id}`

  return (
    <Fragment>
      <TableRow>
        <TableCell sx={amountSx}>{shortDate(entry.date)}</TableCell>
        <TableCell>
          <Box component="b" sx={[{ display: 'block', fontWeight: 600 }, entry.voided && voidedSx]}>{entry.description}</Box>
          {entry.supplier && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{entry.supplier}</Typography>}
          {checking && <Box sx={{ mt: 0.5 }}><StatusTag tone="wait">{t('To check')}</StatusTag></Box>}
          {entry.voided && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{t('Cancelled: {{reason}}', { reason: entry.voidReason })}</Typography>}
        </TableCell>
        <TableCell>{entryCategoryLabel(entry.category)}</TableCell>
        {parts && <TableCell>{accountLabel(entry.account)}</TableCell>}
        <TableCell>
          {!entry.voided && entry.receiptFileId && <FileLink path={`/finance/files/${entry.receiptFileId}`}>{t('See receipt')}</FileLink>}
          {!entry.voided && expense && !entry.receiptFileId && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <StatusTag tone="wait">{t('No receipt')}</StatusTag>
              {writes && (
                <Box component="label" htmlFor={inputId}
                  sx={{ cursor: 'pointer', typography: 'body2', fontWeight: 600, color: 'primary.main', textDecoration: 'underline', textUnderlineOffset: 4, opacity: attach.isPending ? 0.6 : undefined }}>
                  {attach.isPending ? t('Sending…') : t('Attach receipt')}
                  <Box component="input" id={inputId} type="file" accept={acceptedFiles} sx={visuallyHidden} disabled={attach.isPending}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) attach.mutate({ id: entry.id, file }) }} />
                </Box>
              )}
            </Box>
          )}
        </TableCell>
        <TableCell align="right" sx={[amountSx, { fontWeight: 600 }, entry.voided && voidedSx]}>
          {expense ? '− ' : '+ '}{formatCents(entry.amountCents)}
        </TableCell>
        {writes && (
          <TableCell align="right">
            {!entry.voided && !voiding && (
              <Link component="button" type="button" onClick={() => setVoiding(true)} sx={{ typography: 'body2', color: 'text.secondary', textUnderlineOffset: 4, whiteSpace: 'nowrap' }}>
                {t('Cancel entry')}
              </Link>
            )}
          </TableCell>
        )}
      </TableRow>
      {(attach.isError || (voiding && !entry.voided)) && (
        <TableRow>
          <TableCell colSpan={columns}>
            {attach.isError && <ErrorNote>{errorMessage(attach.error)}</ErrorNote>}
            {voiding && !entry.voided && <VoidForm entry={entry} onClose={() => setVoiding(false)} />}
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  )
}
