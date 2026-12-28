import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTranslation } from 'react-i18next'
import { useAreas, useReservations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { AddButton } from '../../components/design-system/add-button/AddButton'
import { Column } from '../../components/design-system/column/Column'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { AreaCard } from '../../components/features/areas/AreaCard'
import { AreaRow } from '../../components/features/areas/AreaRow'
import { openBookings } from '../../lib/areas'
import { todayISO } from '../../lib/dates'

/**
 * The common areas of the building, one card each. For the team a card opens the page of the area, and on a phone each
 * area is a row with a small cover.
 */
export function AreasPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const areas = useAreas()
  // The team sees the bookings of everyone, so its cards tell the next one of each area.
  const reservations = useReservations(writes)
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true })
  const today = todayISO()

  return (
    <Page>
      <PageHeader title={t('Common areas')}>
        {writes && <AddButton label={t('Add area')} to="/areas/new" />}
      </PageHeader>

      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data?.length === 0 && <EmptyState>{t('No common areas yet.')}</EmptyState>}
      {writes && phone
        ? <Stack spacing={1.5}>{areas.data?.map((area) => <AreaRow key={area.id} area={area} />)}</Stack>
        : (
          // The cards share the width of the screen and each row has one height, so no card leaves a hole under it.
          <Row spacing={1.5} autoColumns={{ minWidth: 320, mode: 'auto-fill' }}>
            {areas.data?.map((area) => (
              <Column key={area.id} stretch>
                <AreaCard area={area} writes={writes} next={openBookings(area.id, reservations.data ?? [], today)[0]} />
              </Column>
            ))}
          </Row>
        )}
    </Page>
  )
}
