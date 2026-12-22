import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import type { TFunction } from 'i18next'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useMembers, useSignInOptions, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { language } from '../../i18n'
import { Permission, type SignInOptions } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done, useDone } from '../../components/design-system/done/Done'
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
import { EditPerson } from '../../components/features/people/EditPerson'
import { NewPerson } from '../../components/features/people/NewPerson'
import { PeopleCard, type PersonUnit } from '../../components/features/people/PeopleCard'
import { folded, PageFooter, perPage } from '../../components/features/units/PageFooter'

/** Lists and registers the residents and their condo roles, ten at a time. The address keeps the search and the page. */
export function PeoplePage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canManage = me.can(Permission.MembersManage)
  const members = useMembers()
  const units = useUnits(me.can(Permission.UnitsRead))
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  // The search and the page live in the address, so coming back to the list opens it as the person left it.
  const address = useAddress()
  const query = address.text('q')
  const setPage = (next: number) => address.change({ page: next })
  const [notice, setNotice] = useDone()
  const options = useSignInOptions()

  if (adding) {
    return (
      <Page>
        <PageHeader title={t('Add person')}>
          <Button variant="outlined" color="inherit" startIcon={<Icon name="Back" size={18} />} onClick={() => setAdding(false)}>{t('Back to people')}</Button>
        </PageHeader>
        <Split aside={
          <Card title={t('How the person gets in')}>
            <List dividers>
              <ListItem><Typography variant="body2">{t('Each person signs in with this e-mail, {{ways}}. Residents do not see this list.', { ways: signInWays(options.data, t) })}</Typography></ListItem>
              <ListItem><Typography variant="body2">{t('The phone is what recognizes the person on WhatsApp. A number that is not registered here sees nothing of the building.')}</Typography></ListItem>
            </List>
          </Card>
        }>
          <NewPerson onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was registered.', { name })); setAdding(false); setPage(1) }} />
        </Split>
      </Page>
    )
  }

  const all = members.data?.filter((member) => member.role !== 'Staff') ?? []
  const corrected = all.find((m) => m.userId === editing)
  const unitsOf = new Map<string, PersonUnit[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), { label: unitLabel(unit), kind: r.kind }])
  const text = (userId: string, ...more: string[]) => [...more, ...(unitsOf.get(userId) ?? []).flatMap((u) => [u.label, kindLabel(u.kind)])].join(' ')
  const found = query.trim() === '' ? all : all.filter((m) => folded(text(m.userId, m.name, m.email, roleLabel(m.role))).includes(folded(query.trim())))
  const pages = Math.max(1, Math.ceil(found.length / perPage))
  const shown = Math.min(address.page, pages)
  const list = found.slice((shown - 1) * perPage, shown * perPage)

  return (
    <Page>
      <PageHeader title={t('People')} description={members.data && t('{{count}} people', { count: all.length })}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {notice && <Done>{notice}</Done>}
          {canManage && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('Add person')}</Button>}
        </Box>
      </PageHeader>

      {corrected && (
        <EditPerson key={corrected.userId} member={corrected} actorRole={me.role} onClose={() => setEditing(null)}
          onDone={(message) => { setNotice(message); setEditing(null) }} />
      )}

      {members.isPending && <Skeleton rows={6} label={t('Loading the people')} />}
      {members.isError && <ErrorNote>{errorMessage(members.error)}</ErrorNote>}
      {members.data && (
        <>
          <Box sx={{ display: 'flex' }}>
            <SearchField label={t('Search by name or unit')} value={query} onChange={(value) => address.change({ q: value })} />
          </Box>
          {found.length === 0 ? (
            <EmptyState action={query && <Button variant="outlined" color="inherit" onClick={() => address.change({ q: null })}>{t('Clear the search')}</Button>}>
              {query ? t('Nobody found. Check the name or the unit typed.') : t('Nobody registered yet.')}
            </EmptyState>
          ) : (
            <Card>
              <PeopleCard members={list} canManage={canManage} unitsOf={unitsOf} wide={wide} meId={me.userId}
                onEdit={(member) => { setEditing(member.userId); setNotice(null) }} />
              <PageFooter page={shown} total={found.length} label={t('Pages of the people')} onPage={setPage} />
            </Card>
          )}
        </>
      )}
    </Page>
  )
}

/**
 * Lists the ways a person signs in with their e-mail that this server has on, joined as the language joins choices.
 * @remarks The password is always there; where it is created depends on whether the server sends the link.
 */
function signInWays(options: SignInOptions | undefined, t: TFunction): string {
  const ways = [
    options?.googleClientId ? t('by Google') : null,
    options?.appleClientId ? t('by Apple') : null,
    options?.facebookAppId ? t('by Facebook') : null,
    options?.emailCode ? t('by a code sent to it') : null,
    options?.passwordLink ? t('with the password they create from Create or change the password on the sign-in') : t('with the password they create in My account'),
  ].filter((way): way is string => way !== null)
  return new Intl.ListFormat(language, { type: 'disjunction' }).format(ways)
}
