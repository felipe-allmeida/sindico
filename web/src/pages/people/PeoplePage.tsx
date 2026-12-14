import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { unitLabel } from '../../lib/labels'
import { NewPerson } from '../../components/features/people/NewPerson'
import { PeopleCard } from '../../components/features/people/PeopleCard'

export function PeoplePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canManage = me.can(Permission.MembersManage)
  const members = useMembers()
  const units = useUnits(me.can(Permission.UnitsRead))
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useDone()

  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])

  return (
    <Page>
      <PageHeader title={t('People')} description={members.data && t('{{count}} people', { count: members.data.length })}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {notice && <Done>{notice}</Done>}
          {canManage && !adding && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('Add person')}</Button>}
        </Box>
      </PageHeader>

      {adding && <NewPerson onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was registered.', { name })); setAdding(false) }} />}

      {members.isPending && <Loading />}
      {members.isError && <ErrorNote>{errorMessage(members.error)}</ErrorNote>}
      {members.data && (
        <PeopleCard members={members.data} canManage={canManage} unitsOf={unitsOf} />
      )}
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Each person signs in with a code sent to this e-mail. Residents do not see this list.')}</Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The phone is what recognizes the person on WhatsApp. A number that is not registered here sees nothing of the building.')}</Typography>
    </Page>
  )
}
