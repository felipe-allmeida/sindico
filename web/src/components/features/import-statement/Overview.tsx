import { Row } from '../../design-system/row/Row'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { StatementImport } from '../../../api/types'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { fullDate } from '../../../lib/dates'
import { accountLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { Total } from '../finance/Total'

/**
 * Whether the account written in the file seems to be another than the one chosen. The administrator writes the name of
 * the building with the part inside it, so the file of a part names that part, and the file of the general account names none.
 */
export function namesAnotherAccount(named: string | null, chosen: string, accounts: string[]): boolean {
  const text = (named ?? '').toLocaleUpperCase('pt-BR')
  if (!text.trim()) return false
  if (chosen) return !text.includes(chosen.toLocaleUpperCase('pt-BR'))
  return text.trim() !== 'GERAL' && (accounts.length === 0 || accounts.some((part) => text.includes(part.toLocaleUpperCase('pt-BR'))))
}

type OverviewProps = {
  statement: StatementImport
  done: boolean
  accounts: string[]
}

export function Overview({ statement, done, accounts }: OverviewProps): ReactElement {
  const { t } = useTranslation()
  const named = statement.fileAccount
  const otherAccount = namesAnotherAccount(named, statement.account, accounts)
  const informed = (cents: number | null) => (cents === null ? '—' : formatCents(cents))
  const missing = (cents: number | null) => (cents === null ? t('Not informed in the statement') : undefined)
  const fund = statement.book === 'ReserveFund'
  const { openingBalanceCents: opening, previousClosingCents: before } = statement

  return (
    <>
      <Typography>
        {t('{{file}}: {{from}} to {{to}}, account {{account}}.', {
          file: statement.fileName, from: fullDate(statement.firstDate), to: fullDate(statement.lastDate), account: accountLabel(statement.account),
        })}
      </Typography>
      {otherAccount && !done && (
        <Typography><StatusTag tone="wait">{t('Attention')}</StatusTag> {t('The file says it is of the account "{{named}}". Check the account chosen above before importing.', { named })}</Typography>
      )}
      {fund && (
        <Typography>{t('This file is the statement of the reserve fund. Only the balance of the fund is kept, for the panel; its {{count}} lines do not become entries.', { count: statement.fileLines })}</Typography>
      )}
      {opening !== null && before !== null && opening === before && (
        <Typography><StatusTag tone="good">{t('Checked')}</StatusTag> {t('The file opens with {{amount}}, the same balance the month before closed with.', { amount: formatCents(opening) })}</Typography>
      )}
      {opening !== null && before !== null && opening !== before && (
        <Typography><StatusTag tone="wait">{t('Attention')}</StatusTag> {t('The file opens with {{opening}}, but the month before closed with {{before}} in the statement imported here. Check whether that month was imported after it closed.', { opening: formatCents(opening), before: formatCents(before) })}</Typography>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {fund && <StatusTag tone="good">{done ? t('Balance of the fund recorded') : t('Balance of the fund read')}</StatusTag>}
        {!fund && <StatusTag tone="good">{done ? t('{{count}} entries imported', { count: statement.new }) : t('{{count}} new entries', { count: statement.new })}</StatusTag>}
        {statement.repeated > 0 && <StatusTag tone="off">{t('{{count}} already imported, left out', { count: statement.repeated })}</StatusTag>}
        {statement.invalid > 0 && <StatusTag tone="bad">{t('{{count}} with a problem, left out', { count: statement.invalid })}</StatusTag>}
      </Box>
      <Row component="dl" spacing={1.5}>
        {!fund && <Total sm={6} xl={4} label={t('Income')} value={formatCents(statement.incomeCents)} />}
        {!fund && <Total sm={6} xl={4} label={t('Expenses')} value={formatCents(statement.expenseCents)} />}
        <Total sm={6} xl={4} label={t('Balance')} value={informed(statement.closingBalanceCents)} negative={(statement.closingBalanceCents ?? 0) < 0} note={missing(statement.closingBalanceCents)} />
        <Total sm={6} xl={4} label={t('Reserve fund')} value={informed(statement.reserveFundCents)} note={missing(statement.reserveFundCents)} />
        <Total sm={6} xl={4} label={t('Events fund')} value={informed(statement.eventsFundCents)} note={missing(statement.eventsFundCents)} />
        <Total sm={6} xl={4} label={t('Late fees owed')} value={informed(statement.delinquencyCents)} note={missing(statement.delinquencyCents)} />
      </Row>
    </>
  )
}
