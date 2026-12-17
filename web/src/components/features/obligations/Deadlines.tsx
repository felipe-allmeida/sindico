import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useEffect, useState, type ReactElement } from 'react'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { Done, useDone } from '../../design-system/done/Done'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { List } from '../../design-system/list/List'
import { Row } from '../../design-system/row/Row'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { ClosedObligationsCard } from './ClosedObligationsCard'
import { DeadlinesTable } from './DeadlinesTable'
import { NewObligation } from './NewObligation'
import { ObligationRow } from './ObligationRow'
import { PendingObligations } from './PendingObligations'

/** Four counts go two by two on a phone. */
type TallyProps = { label: string; value: string; tone?: 'bad' | 'wait'; four: boolean }

/** One count of the deadlines in a box; a count that asks for something has a line in the colour of its state on the left. */
function Tally({ label, value, tone, four }: TallyProps): ReactElement {
  return (
    <Column xs={four ? 6 : 4} sm={four ? 3 : 4} sx={{ minWidth: 0, borderRadius: 2, border: 1, borderColor: 'divider', borderLeft: tone ? 3 : 1, borderLeftColor: tone === 'bad' ? 'error.main' : tone === 'wait' ? 'warning.main' : 'divider', bgcolor: 'background.paper', p: { xs: 1.5, sm: 2 } }}>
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
  const [adding, setAdding] = useState(false)
  /** How many deadlines the catalog has just added, said once on arrival. */
  const added = (useLocation().state as { added?: number } | null)?.added
  const [done, setDone] = useDone()
  useEffect(() => { if (added !== undefined) setDone(t('{{count}} deadlines added to the agenda.', { count: added })) }, [added, setDone, t])
  const obligations = useObligations()
  const items = obligations.data?.items ?? []
  const pending = items.filter((o) => o.state === 'Pending')
  const open = items.filter((o) => o.state !== 'Closed' && o.state !== 'Pending').sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
  const closed = items.filter((o) => o.state === 'Closed')
  const usedCatalog = items.some((o) => o.catalogKey !== null)
  const data = obligations.data
  const four = !!data && data.pending > 0

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
      {writes && !adding && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
          <Button variant="contained" onClick={() => setAdding(true)}>{t('Add deadline')}</Button>
          {data && usedCatalog && <Button variant="text" to="/obligations/catalog">{t('Catalog of obligations')}</Button>}
          {done && <Done>{done}</Done>}
        </Box>
      )}
      {adding && <NewObligation onClose={() => setAdding(false)} />}

      {obligations.isPending && <Skeleton rows={5} label={t('Loading the deadlines…')} />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}

      {writes && data && !usedCatalog && (
        <Card title={t('Build the agenda from the catalog')} highlight action={{ label: t('Open the catalog'), to: '/obligations/catalog' }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('The permits, reports and maintenance the law and the standards ask of a building, with how often each one repeats. Pick what applies and say when each was last done.')}
          </Typography>
        </Card>
      )}

      {data && data.open > 0 && (
        <Row component="dl" spacing={1.5}>
          {data.pending > 0 && <Tally four={four} label={t('To be dated')} value={String(data.pending)} tone="wait" />}
          <Tally four={four} label={t('Past due')} value={String(data.overdue)} tone={data.overdue > 0 ? 'bad' : undefined} />
          <Tally four={four} label={t('Due soon')} value={String(data.dueSoon)} tone={data.dueSoon > 0 ? 'wait' : undefined} />
          <Tally four={four} label={t('Up to date')} value={t('{{done}} of {{total}}', { done: data.open - data.overdue - data.dueSoon - data.pending, total: data.open })} />
        </Row>
      )}

      {pending.length > 0 && <PendingObligations obligations={pending} writes={writes} />}
      {data && open.length === 0 && pending.length === 0 && !adding && <EmptyState>{t('No obligations registered yet.')}</EmptyState>}
      {open.length > 0 && (wide
        ? <DeadlinesTable obligations={open} writes={writes} />
        : <Card><List dividers aria-label={t('Building deadlines')}>{open.map((o) => <ObligationRow key={o.id} obligation={o} writes={writes} />)}</List></Card>)}
      {closed.length > 0 && <ClosedObligationsCard closed={closed} />}
    </Box>
  )
}
