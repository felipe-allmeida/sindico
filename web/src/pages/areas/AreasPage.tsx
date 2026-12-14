import { Row } from '../../components/design-system/row/Row'
import { Column } from '../../components/design-system/column/Column'
import { useTranslation } from 'react-i18next'
import { useAreas } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { AreaCard } from '../../components/features/areas/AreaCard'

export function AreasPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const areas = useAreas()

  return (
    <Page>
      <PageHeader title={t('Common areas')} description={t('Hours, capacity and rules of the shared spaces. The WhatsApp assistant answers residents from what is registered here.')}>
      {writes && (
        <Button variant="contained" to="/areas/new">{t('Add area')}</Button>
      )}
      </PageHeader>

      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data?.length === 0 && <EmptyState>{t('No common areas yet.')}</EmptyState>}
      {/* The cards share the width of the screen and each row has one height, so no card leaves a hole under it. */}
      <Row spacing={1.5} autoColumns={{ minWidth: 320, mode: 'auto-fill' }}>
        {areas.data?.map((area) => <Column key={area.id} stretch><AreaCard area={area} writes={writes} /></Column>)}
      </Row>
    </Page>
  )
}
