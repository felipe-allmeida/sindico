import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useVisits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Column } from '../../components/design-system/column/Column'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { currentMonth, monthName, monthOrCurrent, shiftMonth } from '../../lib/dates'
import { NewVisit } from '../../components/features/visits/NewVisit'
import { VisitWeeksCard } from '../../components/features/visits/VisitWeeksCard'
import { VisitCard } from '../../components/features/visits/VisitCard'

export { maxPhotos } from '../../components/features/visits/visits'

/** The visits the manager recorded, a month at a time. The address keeps the month. */
export function VisitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.ServiceWrite)
  const address = useAddress()
  const month = monthOrCurrent(address.text('month'))
  const setMonth = (month: string) => address.change({ month })
  const [adding, setAdding] = useState(false)
  const visits = useVisits(month)

  return (
    <Page>
      <PageHeader title={t('Visits')} description={t('The manager records here what was seen in each visit to the building. Everyone in the building sees this screen.')}>
      {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Record visit')}</Button>}
      </PageHeader>

      {adding && <NewVisit onClose={() => setAdding(false)} />}

      <Box component="nav" aria-label={t('Month')} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <Typography component="b" variant="title" sx={{ minWidth: 176, textAlign: 'center', '&::first-letter': { textTransform: 'uppercase' } }}>{monthName(month)}</Typography>
        <Button variant="outlined" color="inherit" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
      </Box>

      {visits.isPending && <Loading />}
      {visits.isError && <ErrorNote>{errorMessage(visits.error)}</ErrorNote>}
      {visits.data && (
        <VisitWeeksCard visits={visits.data} />
      )}
      {visits.data?.items.length === 0 && <EmptyState>{t('No visits recorded in these weeks.')}</EmptyState>}
      {visits.data && visits.data.items.length > 0 && (
        <Row autoColumns={{ minWidth: 420 }} alignItems="flex-start">
          {visits.data.items.map((visit) => <Column key={visit.id}><VisitCard visit={visit} writes={writes} /></Column>)}
        </Row>
      )}
    </Page>
  )
}
