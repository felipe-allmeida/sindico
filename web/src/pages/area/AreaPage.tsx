import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAreas } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { AreaEditor } from '../../components/features/area/AreaEditor'
import { NewAreaForm } from '../../components/features/area/NewAreaForm'

/** The page of one area, where the team keeps what is registered about it in tabs. A new area starts here too. */
export function AreaPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const areas = useAreas()
  const area = areas.data?.find((a) => a.id === id)

  if (writes && id === 'new') return <Page><NewAreaForm /></Page>
  if (area && writes) return <Page><AreaEditor key={area.id} area={area} /></Page>
  return (
    <Page>
      <DetailHeader back="/areas" backLabel={t('Back to common areas')} title={t('Common areas')} />
      {!writes && <ErrorNote>{t('You do not have permission to do this.')}</ErrorNote>}
      {writes && areas.isPending && <Loading />}
      {writes && areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {writes && areas.data && <ErrorNote>{t('Not found.')}</ErrorNote>}
    </Page>
  )
}
