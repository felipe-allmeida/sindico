import Box from '@mui/material/Box'
import { partLabel } from '../../lib/labels'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Unit } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { NewUnits } from '../../components/features/units/NewUnits'
import { UnitBlockCard } from '../../components/features/units/UnitBlockCard'

export function UnitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canWrite = me.can(Permission.UnitsWrite)
  const canImport = canWrite && me.can(Permission.MembersManage)
  const units = useUnits()
  const members = useMembers(me.can(Permission.MembersRead))
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useDone()

  const blocks = new Map<string, Unit[]>()
  for (const unit of units.data ?? []) {
    const title = [unit.part ? partLabel(unit.part) : '', unit.block ? t('Block {{block}}', { block: unit.block }) : ''].filter(Boolean).join(' · ')
    blocks.set(title, [...(blocks.get(title) ?? []), unit])
  }
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))

  return (
    <Page>
      <PageHeader title={t('Units')} description={units.data && t('{{count}} units', { count: units.data.length })}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {notice && <Done>{notice}</Done>}
          {canImport && !adding && <Button variant="outlined" color="inherit" to="/units/import">{t('Import from a file')}</Button>}
          {canWrite && !adding && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('Add units')}</Button>}
        </Box>
      </PageHeader>

      {adding && <NewUnits onClose={() => setAdding(false)} onDone={(text) => { setNotice(text); setAdding(false) }} />}

      {units.isPending && <Loading />}
      {units.isError && <ErrorNote>{errorMessage(units.error)}</ErrorNote>}
      {units.data?.length === 0 && !adding && (
        <EmptyState action={canImport && <Button variant="contained" to="/units/import">{t('Import from a file')}</Button>}>{t('No units registered yet.')}</EmptyState>
      )}

      {[...blocks.entries()].map(([block, list]) => (
        <UnitBlockCard key={block} block={block} list={list} names={names} members={members.data ?? []} canWrite={canWrite} />
      ))}
    </Page>
  )
}
