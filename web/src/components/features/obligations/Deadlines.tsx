import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { List } from '../../design-system/list/List'
import { Row } from '../../design-system/row/Row'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { ClosedObligationsCard } from './ClosedObligationsCard'
import { DeadlinesTable } from './DeadlinesTable'
import { NewObligation } from './NewObligation'
import { ObligationRow } from './ObligationRow'
import { StandardList } from './StandardList'

type TallyProps = { label: string; value: string; tone?: 'bad' | 'wait' }

/** One count of the deadlines in a box; a count that asks for something has a line in the colour of its state on the left. */
function Tally({ label, value, tone }: TallyProps): ReactElement {
  return (
    <Column xs={4} sx={{ minWidth: 0, borderRadius: 2, border: 1, borderColor: 'divider', borderLeft: tone ? 3 : 1, borderLeftColor: tone === 'bad' ? 'error.main' : tone === 'wait' ? 'warning.main' : 'divider', bgcolor: 'background.paper', p: { xs: 1.5, sm: 2 } }}>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{label}</Typography>
      <Typography component="dd" variant="heading" sx={{ m: 0, mt: 0.5, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
    </Column>
  )
}

/** The deadlines of the building, the nearest first: permits, reports, insurance and maintenance, with each renewal recorded. */
export function Deadlines(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [adding, setAdding] = useState<'none' | 'standard' | 'other'>('none')
  const obligations = useObligations()
  const items = obligations.data?.items ?? []
  const open = items.filter((o) => o.state !== 'Closed').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const closed = items.filter((o) => o.state === 'Closed')
  const data = obligations.data

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
      {writes && adding === 'none' && (
        <Box><Button variant="contained" onClick={() => setAdding('standard')}>{t('Add deadline')}</Button></Box>
      )}
      {adding === 'standard' && <StandardList registered={items} onOther={() => setAdding('other')} onClose={() => setAdding('none')} />}
      {adding === 'other' && <NewObligation onClose={() => setAdding('none')} />}

      {obligations.isPending && <Skeleton rows={5} label={t('Loading the deadlines…')} />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}

      {data && data.open > 0 && (
        <Row component="dl" spacing={1.5}>
          <Tally label={t('Past due')} value={String(data.overdue)} tone={data.overdue > 0 ? 'bad' : undefined} />
          <Tally label={t('Due in 30 days')} value={String(data.dueSoon)} tone={data.dueSoon > 0 ? 'wait' : undefined} />
          <Tally label={t('Up to date')} value={t('{{done}} of {{total}}', { done: data.open - data.overdue - data.dueSoon, total: data.open })} />
        </Row>
      )}

      {data && open.length === 0 && adding === 'none' && (
        <EmptyState action={writes && <Button variant="outlined" color="inherit" onClick={() => setAdding('standard')}>{t('Use the standard list')}</Button>}>
          {t('No obligations registered yet.')}
        </EmptyState>
      )}
      {open.length > 0 && (wide
        ? <DeadlinesTable obligations={open} writes={writes} />
        : <Card><List dividers aria-label={t('Building deadlines')}>{open.map((o) => <ObligationRow key={o.id} obligation={o} writes={writes} />)}</List></Card>)}
      {closed.length > 0 && <ClosedObligationsCard closed={closed} />}
    </Box>
  )
}
