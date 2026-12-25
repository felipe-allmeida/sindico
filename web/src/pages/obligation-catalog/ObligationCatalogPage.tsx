import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAddFromCatalog, useBuildingProfile, useObligationCatalog } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type CatalogItem } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Column } from '../../components/design-system/column/Column'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { Row } from '../../components/design-system/row/Row'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { BuildingProfileForm } from '../../components/features/obligations/BuildingProfileForm'
import { CatalogPicker } from '../../components/features/obligations/CatalogPicker'

const deadlines = '/commitments?tab=deadlines'

/** Where the agenda of the building is built: what it has, then the permits, reports and maintenance that apply to it. */
export function ObligationCatalogPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const header = <DetailHeader back={deadlines} backLabel={t('Building deadlines')} title={t('Catalog of obligations')} />
  if (!me.can(Permission.BuildingWrite)) {
    return <Page>{header}<EmptyState>{t('Only the team builds the agenda of the building.')}</EmptyState></Page>
  }
  return <Page>{header}<Catalog /></Page>
}

function Catalog(): ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const profile = useBuildingProfile()
  const catalog = useObligationCatalog()
  const add = useAddFromCatalog()
  /** What the team changed by hand; the rest follows what the catalog marks for the building. */
  const [changed, setChanged] = useState<Record<string, boolean>>({})
  const [noneChosen, setNoneChosen] = useState(false)

  const shown = (catalog.data ?? []).filter((item) => item.applies)
  const isChecked = (item: CatalogItem) => changed[item.key] ?? (item.chosenByDefault && item.cancelReason === null)
  const chosen = shown.filter((item) => !item.inAgenda && isChecked(item)).map((item) => item.key)
  const toggle = (item: CatalogItem, checked: boolean) => {
    setChanged((current) => ({ ...current, [item.key]: checked }))
    setNoneChosen(false)
  }

  async function submit() {
    if (chosen.length === 0) { setNoneChosen(true); return }
    const created = await add.mutateAsync(chosen).catch(() => null)
    if (created) void navigate(deadlines, { state: { added: created.length } })
  }

  return (
    <>
      <Typography sx={{ color: 'text.secondary' }}>
        {t('Check the list with the technical person in charge of the building. The deadlines start from the law of Porto Alegre and Rio Grande do Sul.')}
      </Typography>
      {(profile.isPending || catalog.isPending) && <Skeleton rows={6} label={t('Loading the catalog…')} />}
      {profile.isError && <ErrorNote>{errorMessage(profile.error)}</ErrorNote>}
      {catalog.isError && <ErrorNote>{errorMessage(catalog.error)}</ErrorNote>}
      {profile.data && <BuildingProfileForm profile={profile.data} />}
      {catalog.data && (
        <>
          <Row autoColumns={{ minWidth: 420 }} alignItems="flex-start">
            <Column><CatalogPicker title={t('Recurring')} items={shown.filter((i) => i.stage === 'Recurring')} isChecked={isChecked} onToggle={toggle} /></Column>
            <Column><CatalogPicker title={t('Setup (newly delivered building)')} items={shown.filter((i) => i.stage === 'Setup')} isChecked={isChecked} onToggle={toggle} /></Column>
          </Row>
          {noneChosen && <ErrorNote>{t('Choose at least one deadline.')}</ErrorNote>}
          {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
          <Box>
            <Button variant="contained" onClick={() => void submit()} disabled={add.isPending}>
              {add.isPending ? t('Sending…') : t('Add {{count}} to the agenda', { count: chosen.length })}
            </Button>
          </Box>
        </>
      )}
    </>
  )
}
