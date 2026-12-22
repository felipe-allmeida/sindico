import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useMarkCommitment } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { LinearProgress } from '../../design-system/linear-progress/LinearProgress'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { StatusTag, type Tone } from '../../design-system/status-tag/StatusTag'
import { monthName } from '../../../lib/dates'
import { CommitmentsMonthNav } from './CommitmentsMonthNav'
import { ContractEditor } from './ContractEditor'
import { linkSx } from './commitmentStyles'
import { useCommitmentRows, type CommitmentRow } from './useCommitmentRows'

/** The colour of the bar of a commitment, the colour of its state. */
const barColor: Record<Tone, 'success' | 'warning' | 'error' | 'inherit'> = { good: 'success', wait: 'warning', bad: 'error', off: 'inherit' }

/** The head of the table: small capitals on the raised colour. */
const headSx = {
  '& th': { typography: 'caption', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', bgcolor: 'background.raised', whiteSpace: 'nowrap' },
} as const

export type ContractCommitmentsProps = {
  /** The month shown, `YYYY-MM`. */
  month: string
  /** Called with the month the person moved to. */
  onMonth: (month: string) => void
}

/** The commitments of the contract in a month: a table on a wide screen, a list on a phone; the manager changes the contract here. */
export function ContractCommitments({ month, onMonth }: ContractCommitmentsProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [editing, setEditing] = useState(false)
  const { contract, rows } = useCommitmentRows(month)
  const mark = useMarkCommitment(month)
  const marks = me.can(Permission.ContractWrite)
  const markProps = { marks, pending: mark.isPending, onMark: (id: string, kept: boolean | null) => mark.mutate({ id, kept }) }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <CommitmentsMonthNav month={month} setMonth={onMonth} />
        {marks && contract.data && !editing && <Button variant="outlined" color="inherit" onClick={() => setEditing(true)}>{t('Change the contract')}</Button>}
      </Box>

      {contract.isPending && <Skeleton rows={4} label={t('Loading the commitments…')} />}
      {contract.isError && <ErrorNote>{errorMessage(contract.error)}</ErrorNote>}
      {editing && contract.data && <Card title={t('Change the contract')}><ContractEditor contract={contract.data} onClose={() => setEditing(false)} /></Card>}
      {mark.isError && <ErrorNote>{errorMessage(mark.error)}</ErrorNote>}

      {contract.data && !editing && rows.every((row) => row.key === 'survey') && <EmptyState>{t('This contract has no commitments yet.')}</EmptyState>}
      {contract.data && !editing && rows.length > 0 && (wide ? (
        <Card>
          <TableContainer>
            <Table size="small" aria-label={t('Commitments of {{month}}', { month: monthName(month) })}>
              <TableHead sx={headSx}>
                <TableRow>
                  <TableCell scope="col">{t('Commitment')}</TableCell>
                  <TableCell scope="col">{t('In the month')}</TableCell>
                  <TableCell scope="col">{t('Situation')}</TableCell>
                  <TableCell scope="col" align="right">{t('Next step')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell component="th" scope="row" sx={{ minWidth: 200 }}>
                      <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{row.name}</Box>
                      <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{row.promise}</Typography>
                    </TableCell>
                    <TableCell sx={{ minWidth: 240, typography: 'body2' }}><Progress row={row} /></TableCell>
                    <TableCell><StatusTag tone={row.tone}>{row.status}</StatusTag></TableCell>
                    <TableCell align="right"><NextStep row={row} {...markProps} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      ) : (
        <Card>
          <List dividers aria-label={t('Commitments of {{month}}', { month: monthName(month) })}>
            {rows.map((row) => (
              <ListItem key={row.key}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{row.name}</Box>
                      <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{row.promise}</Typography>
                    </Box>
                    <StatusTag tone={row.tone}>{row.status}</StatusTag>
                  </Box>
                  <Box sx={{ typography: 'body2' }}><Progress row={row} /></Box>
                  <Box><NextStep row={row} {...markProps} /></Box>
                </Box>
              </ListItem>
            ))}
          </List>
        </Card>
      ))}
    </Box>
  )
}

/** How much of the month's promise was delivered: a bar in the colour of its state and the sentence that says it. */
function Progress({ row }: { row: CommitmentRow }): ReactElement | null {
  const { t } = useTranslation()
  if (row.loading) return <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Loading…')}</Typography>
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      {row.percent !== null && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <LinearProgress variant="determinate" value={row.percent} color={barColor[row.tone]} label={t('{{name}}: {{percent}}%', { name: row.name, percent: row.percent })} />
          </Box>
          <Box component="span" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{row.percent}%</Box>
        </Box>
      )}
      {row.detail}
    </Box>
  )
}

type NextStepProps = {
  row: CommitmentRow
  marks: boolean
  pending: boolean
  onMark: (id: string, kept: boolean | null) => void
}

/** Where to see a measured commitment in detail, or the two marks of a written one for the manager. */
function NextStep({ row, marks, pending, onMark }: NextStepProps): ReactElement | null {
  const { t } = useTranslation()
  const custom = row.custom
  if (custom) {
    if (!marks) return null
    return (
      <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', gap: 1 }}>
        {([true, false] as const).map((kept) => (
          <Button key={String(kept)} variant="outlined" color="inherit" disabled={pending} aria-pressed={custom.kept === kept}
            aria-label={kept ? t('Mark "{{text}}" as kept', { text: custom.text }) : t('Mark "{{text}}" as not kept', { text: custom.text })}
            onClick={() => onMark(custom.id, custom.kept === kept ? null : kept)}>
            {kept ? t('Was kept') : t('Was not kept')}
          </Button>
        ))}
      </Box>
    )
  }
  if (!row.link) return null
  return <MuiLink component={Link} to={row.link.to} variant="body2" sx={[linkSx, { whiteSpace: 'nowrap' }]}>{row.link.label} ›</MuiLink>
}
