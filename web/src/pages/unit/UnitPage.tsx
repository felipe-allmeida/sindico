import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../api/client'
import { useMembers, useUnit, useUnitLayout } from '../../api/queries'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Avatar } from '../../components/design-system/avatar/Avatar'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { Tag } from '../../components/design-system/tag/Tag'
import { EditUnit } from '../../components/features/units/EditUnit'
import { AddPerson } from '../../components/features/units/AddPerson'
import { ChangePerson } from '../../components/features/units/ChangePerson'
import { LeaveUnit } from '../../components/features/units/LeaveUnit'
import { initials, kindLabel, partLabel, roleLabel } from '../../lib/labels'
import { phoneLabel } from '../../lib/phone'
import { blockLabel, unitsAddress } from '../../lib/units'

/**
 * One unit: where it is, its people with how each is linked to it and their contacts, and for the team the ways to
 * correct it, to add a person, to change one and to say that one left.
 * @remarks With a tenant or a short-stay operator in the unit, its owner shows as not living there. The unit is
 * deleted only while nobody is in it. Adding, changing and taking out a person ask for the permission to manage
 * people too, because they register people and end their access.
 */
export function UnitPage() {
  const { t } = useTranslation()
  const { unitId = '' } = useParams()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const canWrite = me.can(Permission.UnitsWrite)
  const unit = useUnit(unitId)
  const layout = useUnitLayout()
  const canManage = canWrite && me.can(Permission.MembersManage)
  const members = useMembers(canManage)
  const [open, setOpen] = useState<'edit' | 'add' | { change: string } | null>(null)
  const [notice, setNotice] = useDone()
  const arrived = (useLocation().state as { notice?: string } | null)?.notice
  const word = layout.data?.blockWord ?? 'Block'

  if (unit.isPending) return <Page><Skeleton rows={4} label={t('Loading the unit')} /></Page>
  if (unit.isError) return <Page><DetailHeader back="/units" backLabel={t('Units')} title={t('Unit')} /><ErrorNote>{errorMessage(unit.error)}</ErrorNote></Page>

  const { part, block, number, people } = unit.data
  const place = [part ? partLabel(part) : '', block ? blockLabel(word, block) : ''].filter(Boolean).join(', ')
  const back = unitsAddress(part, block)
  const changing = open && typeof open === 'object' ? people.find((p) => p.userId === open.change) : undefined

  return (
    <Page>
      <DetailHeader back={back} backLabel={t('Units')} title={t('Unit {{unit}}', { unit: number })}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
          <Typography sx={{ color: 'text.secondary' }}>{place}</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            {(notice ?? arrived) && <Done>{notice ?? arrived}</Done>}
            {canWrite && open !== 'edit' && <Button variant="outlined" color="inherit" onClick={() => setOpen('edit')}>{t('Correct unit')}</Button>}
          </Box>
        </Box>
      </DetailHeader>

      {open === 'edit' && (
        <EditUnit unit={unit.data} parts={(layout.data?.parts ?? []).map((p) => p.name)} blockWord={word} canDelete={people.length === 0}
          onClose={() => setOpen(null)}
          onDone={(message, deleted) => { setOpen(null); if (deleted) void navigate(back, { state: { notice: message } }); else setNotice(message) }} />
      )}

      <Card title={t('People')} action={canManage && open !== 'add' ? { label: t('Add person'), onClick: () => setOpen('add') } : undefined}>
        {people.length === 0 && <Typography sx={{ color: 'text.secondary' }}>{t('Nobody registered in this unit.')}</Typography>}
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {people.map((person) => (
            <Box component="li" key={person.userId} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 1.25, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 } }}>
              <Avatar alt="">{initials(person.name)}</Avatar>
              <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1 }}>
                  <Box component="b" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{person.name}</Box>
                  {person.role !== 'Resident' && <Tag>{roleLabel(person.role)}</Tag>}
                </Box>
                <Box sx={{ typography: 'body2', color: 'text.secondary' }}>
                  {kindLabel(person.kind)}{person.livesHere ? '' : ` · ${t('does not live here')}`}
                </Box>
                <Box sx={{ typography: 'body2', color: 'text.secondary', overflowWrap: 'anywhere' }}>
                  {person.phone ? phoneLabel(person.phone) : <Box component="strong" sx={{ color: 'warning.dark', fontWeight: 600 }}>{t('Phone missing')}</Box>}
                  {' · '}{person.email}
                </Box>
              </Box>
              {canManage && (
                <Box sx={{ display: 'contents' }}>
                  <Button variant="outlined" color="inherit" aria-label={t('Change {{name}}', { name: person.name })} onClick={() => setOpen({ change: person.userId })}>{t('Change')}</Button>
                  <LeaveUnit unit={unit.data} person={person} onDone={setNotice} />
                </Box>
              )}
            </Box>
          ))}
        </Box>
      </Card>

      {open === 'add' && (
        <AddPerson unit={unit.data} linked={people.map((p) => p.userId)} members={members.data ?? []} onClose={() => setOpen(null)}
          onDone={(message) => { setOpen(null); setNotice(message) }} />
      )}
      {changing && (
        <ChangePerson key={changing.userId} unitId={unitId} person={changing} onClose={() => setOpen(null)}
          onDone={(message) => { setOpen(null); setNotice(message) }} />
      )}
    </Page>
  )
}
