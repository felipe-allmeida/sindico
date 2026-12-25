import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAreas, useRemoveArea } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Card } from '../../components/design-system/card/Card'
import { Page } from '../../components/design-system/page/Page'
import { Split } from '../../components/design-system/split/Split'
import { smallLink, muted } from '../../components/features/areas/look'
import { AreaForm } from '../../components/features/area/AreaForm'
import { AreaPhotosCard } from '../../components/features/area/AreaPhotosCard'
import { RemoveAreaCard } from '../../components/features/area/RemoveAreaCard'

/** The page of one area, where the team changes what is registered, keeps its photos and removes it. A new area starts here too. */
export function AreaPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const areas = useAreas()
  const remove = useRemoveArea()
  const area = areas.data?.find((a) => a.id === id)
  const back = <Link component={RouterLink} to="/areas" variant="body2" sx={smallLink}>‹ {t('Back to common areas')}</Link>

  if (!me.can(Permission.BuildingWrite)) return <Page>{back}<ErrorNote>{t('You do not have permission to do this.')}</ErrorNote></Page>
  if (id === 'new') {
    return (
      <Page>
        {back}
        <Split aside={<Card title={t('Photos')}><Typography variant="body2" sx={muted}>{t('Save the area to add its photos.')}</Typography></Card>}>
          <AreaForm onSaved={(saved) => navigate(`/areas/${saved.id}`)} onCancel={() => navigate('/areas')} />
        </Split>
      </Page>
    )
  }

  return (
    <Page>
      {back}
      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data && !area && <ErrorNote>{t('Not found.')}</ErrorNote>}
      {area && (
        <Split aside={
          <Stack spacing={1.5}>
            <AreaPhotosCard area={area} />
            <RemoveAreaCard area={area} removeFailed={remove.isError} error={remove.error} pending={remove.isPending} onRemove={() => remove.mutate(area.id, { onSuccess: () => navigate('/areas') })} />
          </Stack>
        }>
          <AreaForm key={area.id} area={area} onSaved={() => navigate('/areas')} onCancel={() => navigate('/areas')} />
        </Split>
      )}
    </Page>
  )
}
