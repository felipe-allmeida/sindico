import Box from '@mui/material/Box'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Unit } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done, useDone } from '../../components/design-system/done/Done'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { kindLabel, partLabel, unitLabel } from '../../lib/labels'
import { EditUnit } from '../../components/features/units/EditUnit'
import { LinkPerson } from '../../components/features/units/LinkPerson'
import { NewUnits } from '../../components/features/units/NewUnits'
import { folded, PageFooter, perPage } from '../../components/features/units/PageFooter'
import { UnitsTable } from '../../components/features/units/UnitsTable'

/** The units of the building and who is linked to each one: a table on a wide screen, a list on a phone, ten at a time. The address keeps the search and the page. */
export function UnitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canWrite = me.can(Permission.UnitsWrite)
  const canImport = canWrite && me.can(Permission.MembersManage)
  const units = useUnits()
  const members = useMembers(me.can(Permission.MembersRead))
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [adding, setAdding] = useState(false)
  const [linking, setLinking] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  // The search and the page live in the address, so coming back to the list opens it as the person left it.
  const address = useAddress()
  const query = address.text('q')
  const [notice, setNotice] = useDone()

  const all = units.data ?? []
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const text = (unit: Unit) => [unitLabel(unit), unit.number, partLabel(unit.part), ...unit.residents.flatMap((r) => [names.get(r.userId) ?? '', kindLabel(r.kind)])].join(' ')
  const found = query.trim() === '' ? all : all.filter((unit) => folded(text(unit)).includes(folded(query.trim())))
  const pages = Math.max(1, Math.ceil(found.length / perPage))
  const shown = Math.min(address.page, pages)
  const list = found.slice((shown - 1) * perPage, shown * perPage)
  const linked = all.find((u) => u.id === linking)
  const corrected = all.find((u) => u.id === editing)
  const blocks = new Set(all.map((u) => `${u.part}|${u.block}`).filter((b) => b !== '|')).size

  return (
    <Page>
      <PageHeader title={t('Units')} description={units.data && [t('{{count}} units', { count: all.length }), blocks > 1 ? t('{{count}} blocks', { count: blocks }) : ''].filter(Boolean).join(' · ')}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {notice && <Done>{notice}</Done>}
          {canImport && !adding && <Button variant="outlined" color="inherit" to="/units/import">{t('Import from a file')}</Button>}
          {canWrite && !adding && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('Add units')}</Button>}
        </Box>
      </PageHeader>

      {adding && <NewUnits onClose={() => setAdding(false)} onDone={(message) => { setNotice(message); setAdding(false) }} />}
      {corrected && <EditUnit key={corrected.id} unit={corrected} onClose={() => setEditing(null)} onDone={(message) => { setNotice(message); setEditing(null) }} />}
      {linked && <LinkPerson key={linked.id} unit={linked} members={members.data ?? []} onClose={() => setLinking(null)} />}

      {units.isPending && <Skeleton rows={6} label={t('Loading the units')} />}
      {units.isError && <ErrorNote>{errorMessage(units.error)}</ErrorNote>}
      {units.data?.length === 0 && !adding && (
        <EmptyState action={canImport && <Button variant="contained" to="/units/import">{t('Import from a file')}</Button>}>{t('No units registered yet.')}</EmptyState>
      )}

      {all.length > 0 && (
        <>
          <Box sx={{ display: 'flex' }}>
            <SearchField label={t('Search by unit or name')} value={query} onChange={(value) => address.change({ q: value })} />
          </Box>
          {found.length === 0 ? (
            <EmptyState action={<Button variant="outlined" color="inherit" onClick={() => address.change({ q: null })}>{t('Clear the search')}</Button>}>
              {t('No unit found. Check the number or the name typed.')}
            </EmptyState>
          ) : (
            <Card>
              <UnitsTable units={list} names={names} canWrite={canWrite} wide={wide} onLink={(unit) => { setLinking(unit.id); setEditing(null); setAdding(false) }}
                onEdit={(unit) => { setEditing(unit.id); setLinking(null); setAdding(false); setNotice(null) }} />
              <PageFooter page={shown} total={found.length} label={t('Pages of the units')} onPage={(next) => address.change({ page: next })} />
            </Card>
          )}
        </>
      )}
    </Page>
  )
}
