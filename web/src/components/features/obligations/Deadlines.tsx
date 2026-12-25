import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useEffect, type ReactElement } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useAddress } from '../../../app/routing/address'
import { useCurrentUser } from '../../../app/session/me'
import { Card } from '../../design-system/card/Card'
import { Done, useDone } from '../../design-system/done/Done'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { todayISO } from '../../../lib/dates'
import { yearRange } from '../../../lib/deadlines'
import { ClosedObligationsCard } from './ClosedObligationsCard'
import { MonthList } from './MonthList'
import { PendingBand } from './PendingBand'
import { YearGrid } from './YearGrid'

/**
 * The deadlines of the building: permits, reports, insurance and maintenance. A wide screen shows the year in a grid,
 * a phone shows month by month; the ones still without a date are asked for in a band above, outside the list.
 * @remarks The year and the month shown live in the address, so a reload or a shared link opens the same view.
 */
export function Deadlines(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('lg'), { noSsr: true })
  const address = useAddress()
  /** How many deadlines the catalog has just added, said once on arrival. */
  const added = (useLocation().state as { added?: number } | null)?.added
  const [done, setDone] = useDone()
  useEffect(() => { if (added !== undefined) setDone(t('{{count}} deadlines added to the agenda.', { count: added })) }, [added, setDone, t])
  const obligations = useObligations()
  const data = obligations.data
  const items = data?.items ?? []
  const dated = items.filter((o) => o.state !== 'Pending')
  const closed = items.filter((o) => o.state === 'Closed')
  const usedCatalog = items.some((o) => o.catalogKey !== null)

  const today = todayISO()
  const range = yearRange(dated, today)
  const askedYear = Number(address.text('year'))
  const year = Number.isInteger(askedYear) && askedYear >= range.first && askedYear <= range.last ? askedYear : Number(today.slice(0, 4))
  const askedMonth = address.text('ym')
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(askedMonth) && askedMonth >= `${range.first}-01` && askedMonth <= `${range.last}-12` ? askedMonth : today.slice(0, 7)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
      {done && <Done>{done}</Done>}
      {obligations.isPending && <Skeleton rows={5} label={t('Loading the deadlines…')} />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}

      {writes && data && !usedCatalog && (
        <Card title={t('Build the agenda from the catalog')} highlight action={{ label: t('Open the catalog'), to: '/obligations/catalog' }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {t('The permits, reports and maintenance the law and the standards ask of a building, with how often each one repeats. Pick what applies and say when each was last done.')}
          </Typography>
        </Card>
      )}

      {data && <PendingBand count={data.pending} writes={writes} />}
      {data && items.length === 0 && <EmptyState>{t('No obligations registered yet.')}</EmptyState>}
      {dated.length > 0 && (wide
        ? <YearGrid obligations={dated} writes={writes} year={year} onYear={(next) => address.change({ year: next === Number(today.slice(0, 4)) ? null : next })} />
        : <MonthList obligations={dated} writes={writes} month={month} onMonth={(next) => address.change({ ym: next === today.slice(0, 7) ? null : next })} />)}
      {writes && data && usedCatalog && (
        <Link component={RouterLink} to="/obligations/catalog" variant="body2" sx={{ alignSelf: 'flex-start', fontWeight: 600, textUnderlineOffset: 4 }}>{t('Catalog of obligations')} ›</Link>
      )}
      {closed.length > 0 && <ClosedObligationsCard closed={closed} />}
    </Box>
  )
}
