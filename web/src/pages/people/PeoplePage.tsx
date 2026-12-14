import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddMember, useAssignResident, useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type ResidentKind, type Role } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { Avatar } from '../../components/base/Avatar'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { Done, useDone } from '../../components/base/Done'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { Tag } from '../../components/base/Tag'
import { PageHeader } from '../../components/composed/PageHeader'
import { List, ListItem } from '../../components/base/List'
import { Input } from '../../components/base/Input'
import { Select } from '../../components/base/Select'
import { Page } from '../../components/base/Page'
import { grantableRoles, kindLabel, kinds, roleLabel, unitLabel } from '../../lib/labels'
import { phoneLabel } from '../../lib/phone'
import { newPersonSchema, phoneSchema, type NewPersonForm, type PhoneForm } from '../../lib/schemas'
import type { Member } from '../../api/types'

/** A text kept on one line, cut with an ellipsis when it does not fit. */
const truncate = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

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
          {canManage && !adding && <Button onClick={() => { setAdding(true); setNotice(null) }}>{t('Add person')}</Button>}
        </Box>
      </PageHeader>

      {adding && <NewPerson onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was registered.', { name })); setAdding(false) }} />}

      {members.isPending && <Loading />}
      {members.isError && <ErrorNote>{errorMessage(members.error)}</ErrorNote>}
      {members.data && (
        <Card>
          <List>
            {members.data.map((m) => (
              <ListItem key={m.userId} sx={{
                display: 'grid', alignItems: { xs: 'start', sm: 'center' }, columnGap: 1.5, rowGap: 1,
                gridTemplateColumns: { xs: 'auto minmax(0, 1fr)', sm: 'auto minmax(0, 1fr) minmax(0, 1fr)' },
              }}>
                <Avatar name={m.name} />
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <Box component="b" sx={{ display: 'block', fontWeight: 600, ...truncate }}>{m.name}</Box>
                  <Box component="span" sx={{ display: 'block', typography: 'caption', color: 'text.secondary', ...truncate }}>{m.email}</Box>
                  <PhoneLine member={m} canManage={canManage} />
                </Box>
                <Box sx={{ gridColumnStart: { xs: 2, sm: 3 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5, justifyContent: { sm: 'flex-end' } }}>
                  {(unitsOf.get(m.userId) ?? []).map((label) => (
                    <Tag key={label}><Box component="span" sx={{ display: 'block', overflowWrap: 'anywhere', whiteSpace: 'normal' }}>{label}</Box></Tag>
                  ))}
                  <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{roleLabel(m.role)}</Typography>
                </Box>
              </ListItem>
            ))}
          </List>
        </Card>
      )}
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Each person signs in with a code sent to this e-mail. Residents do not see this list.')}</Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The phone is what recognizes the person on WhatsApp. A number that is not registered here sees nothing of the building.')}</Typography>
    </Page>
  )
}

/** The phone of a person and, for who manages people, the way to set, change or remove it. */
function PhoneLine({ member, canManage }: { member: Member; canManage: boolean }) {
  const { t } = useTranslation()
  const save = useAddMember()
  const [editing, setEditing] = useState(false)
  const form = useForm<PhoneForm>({ resolver: zodResolver(phoneSchema), defaultValues: { phone: '' } })
  const error = form.formState.errors.phone?.message
  const field = `phone-${member.userId}`

  if (!editing) {
    return (
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, typography: 'caption', color: 'text.secondary' }}>
        <span>{member.phone ? phoneLabel(member.phone) : t('No phone')}</span>
        {canManage && (
          <Link component="button" type="button" sx={{ textUnderlineOffset: 4 }}
            aria-label={t('Change the phone of {{name}}', { name: member.name })}
            onClick={() => { form.reset({ phone: member.phone ? phoneLabel(member.phone) : '' }); save.reset(); setEditing(true) }}>
            {member.phone ? t('Change') : t('Add phone')}
          </Link>
        )}
      </Box>
    )
  }

  const submit = form.handleSubmit(async ({ phone }) => {
    const saved = await save.mutateAsync({ name: member.name, email: member.email, role: member.role, phone }).then(() => true, () => false)
    if (saved) setEditing(false)
  })

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Field label={t('Phone of {{name}}', { name: member.name })} htmlFor={field} error={error} hint={t('Leave it empty to remove the phone.')}>
        <Input id={field} type="tel" inputMode="tel" autoComplete="off" autoFocus aria-invalid={!!error} {...form.register('phone')} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" disabled={save.isPending}>{t('Save')}</Button>
        <Button variant="ghost" onClick={() => setEditing(false)}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}

function NewPerson({ onClose, onDone }: { onClose: () => void; onDone: (name: string) => void }) {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const add = useAddMember()
  const assign = useAssignResident()
  const units = useUnits(me.can(Permission.UnitsRead))
  const roles = grantableRoles(me.role)
  const form = useForm<NewPersonForm>({
    resolver: zodResolver(newPersonSchema),
    defaultValues: { name: '', email: '', role: 'Resident', phone: '', unitId: '', kind: 'Owner' },
  })
  const errors = form.formState.errors
  const failure = add.error ?? assign.error

  const submit = form.handleSubmit(async ({ name, email, role, phone, unitId, kind }) => {
    const person = await add.mutateAsync({ name, email, role: role as Role, ...(phone ? { phone } : {}) }).catch(() => null)
    if (!person) return
    if (unitId) {
      const linked = await assign.mutateAsync({ unitId, userId: person.userId, kind: kind as ResidentKind }).then(() => true, () => false)
      if (!linked) return
    }
    onDone(name)
  })

  return (
    <Card title={t('Add person')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
          <Field label={t('Name')} htmlFor="name" error={errors.name?.message}>
            <Input id="name" autoComplete="off" aria-invalid={!!errors.name} {...form.register('name')} />
          </Field>
          <Field label={t('E-mail')} htmlFor="person-email" error={errors.email?.message}>
            <Input id="person-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...form.register('email')} />
          </Field>
          <Field label={t('Role')} htmlFor="role">
            <Select id="role" {...form.register('role')}>
              {roles.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </Select>
          </Field>
          <Field label={t('Phone with WhatsApp (optional)')} htmlFor="person-phone" error={errors.phone?.message}>
            <Input id="person-phone" type="tel" inputMode="tel" autoComplete="off" aria-invalid={!!errors.phone} {...form.register('phone')} />
          </Field>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5, gridColumn: { sm: 'span 2' } }}>
            <Field label={t('Unit (optional)')} htmlFor="unit">
              <Select id="unit" {...form.register('unitId')}>
                <option value="">{t('None')}</option>
                {(units.data ?? []).map((u) => <option key={u.id} value={u.id}>{unitLabel(u)}</option>)}
              </Select>
            </Field>
            <Field label={t('Relation to the unit')} htmlFor="kind">
              <Select id="kind" {...form.register('kind')}>
                {kinds.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}
              </Select>
            </Field>
          </Box>
        </Box>
        {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button type="submit" disabled={add.isPending || assign.isPending}>{t('Register')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
