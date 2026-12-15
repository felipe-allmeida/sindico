import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import MuiLink from '@mui/material/Link'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { Fragment, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Statement } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { monthName } from '../../../lib/dates'
import { formatCents } from '../../../lib/money'
import { MonthDetail } from './MonthDetail'
import { shortCents } from './money'
import { moneyOf, shortMonth } from './period'
import { amountSx, headSx } from './tableSx'

type MonthsCardProps = {
  statements: Statement[]
  account: string | null
  /** A table on a wide screen; a list of months on a phone. */
  wide: boolean
  /** The balance at the end of each month, in the order of the statements, when it can be worked out. */
  balances?: number[] | null
  /** How many things each month still has to check, by month. */
  toCheck?: ReadonlyMap<string, number>
}

const negative = (cents: number) => (cents < 0 ? { color: 'error.main' } : undefined)
const nothingToCheck: ReadonlyMap<string, number> = new Map()

/** The months of the period one by one, each opening to where its money went. */
export function MonthsCard({ statements, account, wide, balances = null, toCheck = nothingToCheck }: MonthsCardProps): ReactElement {
  const { t } = useTranslation()
  const columns = balances ? 6 : 5
  const checkTag = (month: string) => {
    const count = toCheck.get(month)
    return count ? <StatusTag tone="wait">{t('{{count}} to check', { count })}</StatusTag> : null
  }
  const [open, setOpen] = useState<string | null>(null)
  const toggle = (month: string) => setOpen(open === month ? null : month)
  const receipts = (expenses: number, withReceipt: number) => (expenses === 0 ? '—' : t('{{done}} of {{total}}', { done: withReceipt, total: expenses }))

  return (
    <Card title={t('Month by month')} action={<Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Open a month to see its expenses')}</Typography>}>
      {wide ? (
        <TableContainer>
          <Table size="small" aria-label={t('Month by month')}>
            <TableHead sx={headSx}>
              <TableRow>
                <TableCell scope="col">{t('Month')}</TableCell>
                <TableCell scope="col" align="right">{t('Income')}</TableCell>
                <TableCell scope="col" align="right">{t('Expenses')}</TableCell>
                <TableCell scope="col" align="right">{t('Result')}</TableCell>
                <TableCell scope="col" align="right">{t('With receipt')}</TableCell>
                {balances && <TableCell scope="col" align="right">{t('Balance at the end')}</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {statements.map((statement, i) => {
                const money = moneyOf(statement, account)
                const shown = open === statement.month
                return (
                  <Fragment key={statement.month}>
                    <TableRow hover>
                      <TableCell component="th" scope="row">
                        <MuiLink component="button" type="button" aria-expanded={shown} onClick={() => toggle(statement.month)}
                          sx={{ fontWeight: 600, textUnderlineOffset: 4, '&::first-letter': { textTransform: 'uppercase' } }}>
                          {monthName(statement.month)}
                        </MuiLink>
                        {toCheck.has(statement.month) && <Box component="span" sx={{ ml: 1 }}>{checkTag(statement.month)}</Box>}
                      </TableCell>
                      <TableCell align="right" sx={amountSx}>{formatCents(money.incomeCents)}</TableCell>
                      <TableCell align="right" sx={amountSx}>{formatCents(money.expenseCents)}</TableCell>
                      <TableCell align="right" sx={[amountSx, negative(money.resultCents) ?? {}]}>{formatCents(money.resultCents)}</TableCell>
                      <TableCell align="right" sx={amountSx}>{receipts(money.expenses, money.withReceipt)}</TableCell>
                      {balances && <TableCell align="right" sx={[amountSx, { fontWeight: 600 }, negative(balances[i]!) ?? {}]}>{formatCents(balances[i]!)}</TableCell>}
                    </TableRow>
                    {shown && (
                      <TableRow>
                        <TableCell colSpan={columns} sx={{ p: 0 }}><MonthDetail statement={statement} account={account} /></TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {statements.map((statement) => {
            const money = moneyOf(statement, account)
            const shown = open === statement.month
            return (
              <Box component="li" key={statement.month} sx={{ borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 } }}>
                <ButtonBase onClick={() => toggle(statement.month)} aria-expanded={shown}
                  sx={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0.75, py: 1.5, textAlign: 'left', borderRadius: 1 }}>
                  <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
                    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                      <Box component="b" sx={{ fontWeight: 600 }}>{shortMonth(statement.month)}</Box>
                      {checkTag(statement.month)}
                    </Box>
                    <Typography component="span" variant="caption" sx={{ color: 'primary.main', fontWeight: 600 }}>{shown ? t('Close') : t('See expenses')}</Typography>
                  </Box>
                  <Box component="span" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
                    {[
                      { label: t('came in'), cents: money.incomeCents },
                      { label: t('went out'), cents: money.expenseCents },
                      { label: t('in the month'), cents: money.resultCents },
                    ].map(({ label, cents }) => (
                      <Box component="span" key={label} sx={{ minWidth: 0 }}>
                        <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{label}</Typography>
                        <Box component="span" title={formatCents(cents)} sx={[amountSx, { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis' }, negative(cents) ?? {}]}>
                          {shortCents(cents)}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </ButtonBase>
                {shown && <MonthDetail statement={statement} account={account} />}
              </Box>
            )
          })}
        </Box>
      )}
    </Card>
  )
}
