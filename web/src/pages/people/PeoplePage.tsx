import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done } from '../../components/design-system/done/Done'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Icon } from '../../components/design-system/icon/Icon'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { Split } from '../../components/design-system/split/Split'
import { kindLabel, roleLabel, unitLabel } from '../../lib/labels'
import { AccessLink } from '../../components/features/people/AccessLink'
import { NewPerson } from '../../components/features/people/NewPerson'
import { PeopleCard, type PersonUnit } from '../../components/features/people/PeopleCard'
import { folded, PageFooter, perPage } from '../../components/features/units/PageFooter'

/**
 * The people of the building, ten at a time: a table on a wide screen, a list on a phone, and the form to add one, which
 * offers the access link of the person once they are saved.
 */
export function PeoplePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canManage = me.can(Permission.MembersManage)
  const members = useMembers()
  const units = useUnits(me.can(Permission.UnitsRead))
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [adding, setAdding] = useState(false)
  // The person just registered, whose access link the screen offers before going back to the list.
  const [added, setAdded] = useState<{ name: string; userId: string } | null>(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  if (adding) {
    const back = () => { setAdding(false); setAdded(null) }
    const person = added && members.data?.find((m) => m.userId === added.userId)
    return (
      <Page>
        <PageHeader title={t('Add person')}>
          <Button variant="outlined" color="inherit" startIcon={<Icon name="Back" size={18} />} onClick={back}>{t('Back to people')}</Button>
        </PageHeader>
        <Split aside={
          <Card title={t('How the person gets in')}>
            <List dividers>
              <ListItem><Typography variant="body2">{t('Each person signs in with Google using this e-mail, or with the password they create from the access link. Residents do not see this list.')}</Typography></ListItem>
              <ListItem><Typography variant="body2">{t('The phone is what recognizes the person on WhatsApp. A number that is not registered here sees nothing of the building.')}</Typography></ListItem>
            </List>
          </Card>
        }>
          {added ? (
            <Card>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Done>{t('{{name}} was registered.', { name: added.name })}</Done>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Generate the access link and send it to the person: there they create their password.')}</Typography>
                {/* The list comes again with the person in it, as the server knows them. */}
                {person && <AccessLink member={person} />}
              </Box>
            </Card>
          ) : (
            <NewPerson onClose={back} onDone={(name, userId) => { setAdded({ name, userId }); setPage(1) }} />
          )}
        </Split>
      </Page>
    )
  }

  const all = members.data ?? []
  const unitsOf = new Map<string, PersonUnit[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), { label: unitLabel(unit), kind: r.kind }])
  const text = (userId: string, ...more: string[]) => [...more, ...(unitsOf.get(userId) ?? []).flatMap((u) => [u.label, kindLabel(u.kind)])].join(' ')
  const found = query.trim() === '' ? all : all.filter((m) => folded(text(m.userId, m.name, m.email, roleLabel(m.role))).includes(folded(query.trim())))
  const pages = Math.max(1, Math.ceil(found.length / perPage))
  const shown = Math.min(page, pages)
  const list = found.slice((shown - 1) * perPage, shown * perPage)

  return (
    <Page>
      <PageHeader title={t('People')} description={members.data && t('{{count}} people', { count: all.length })}>
        {canManage && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add person')}</Button>}
      </PageHeader>

      {members.isPending && <Skeleton rows={6} label={t('Loading the people')} />}
      {members.isError && <ErrorNote>{errorMessage(members.error)}</ErrorNote>}
      {members.data && (
        <>
          <Box sx={{ display: 'flex' }}>
            <SearchField label={t('Search by name or unit')} value={query} onChange={(value) => { setQuery(value); setPage(1) }} />
          </Box>
          {found.length === 0 ? (
            <EmptyState action={query && <Button variant="outlined" color="inherit" onClick={() => setQuery('')}>{t('Clear the search')}</Button>}>
              {query ? t('Nobody found. Check the name or the unit typed.') : t('Nobody registered yet.')}
            </EmptyState>
          ) : (
            <Card>
              <PeopleCard members={list} canManage={canManage} unitsOf={unitsOf} wide={wide} />
              <PageFooter page={shown} total={found.length} label={t('Pages of the people')} onPage={setPage} />
            </Card>
          )}
        </>
      )}
    </Page>
  )
}
