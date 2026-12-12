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
        <div className="flex flex-wrap items-center gap-3">
          {notice && <Done>{notice}</Done>}
          {canManage && !adding && <Button onClick={() => { setAdding(true); setNotice(null) }}>{t('Add person')}</Button>}
        </div>
      </PageHeader>

      {adding && <NewPerson onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was registered.', { name })); setAdding(false) }} />}

      {members.isPending && <Loading />}
      {members.isError && <ErrorNote>{errorMessage(members.error)}</ErrorNote>}
      {members.data && (
        <Card>
          <List>
            {members.data.map((m) => (
              <ListItem key={m.userId} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                <Avatar name={m.name} />
                <div className="flex flex-col gap-1">
                  <b className="block truncate font-semibold">{m.name}</b>
                  <span className="block truncate text-caption text-muted">{m.email}</span>
                  <PhoneLine member={m} canManage={canManage} />
                </div>
                <div className="col-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-start-3 sm:justify-end">
                  {(unitsOf.get(m.userId) ?? []).map((label) => (
                    <Tag key={label}><span className="block wrap-anywhere whitespace-normal">{label}</span></Tag>
                  ))}
                  <span className="text-small text-muted">{roleLabel(m.role)}</span>
                </div>
              </ListItem>
            ))}
          </List>
        </Card>
      )}
      <p className="text-caption text-muted">{t('Each person signs in with a code sent to this e-mail. Residents do not see this list.')}</p>
      <p className="text-caption text-muted">{t('The phone is what recognizes the person on WhatsApp. A number that is not registered here sees nothing of the building.')}</p>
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
      <span className="flex flex-wrap items-center gap-x-3 text-caption text-muted">
        <span>{member.phone ? phoneLabel(member.phone) : t('No phone')}</span>
        {canManage && (
          <button type="button" className="underline underline-offset-4"
            aria-label={t('Change the phone of {{name}}', { name: member.name })}
            onClick={() => { form.reset({ phone: member.phone ? phoneLabel(member.phone) : '' }); save.reset(); setEditing(true) }}>
            {member.phone ? t('Change') : t('Add phone')}
          </button>
        )}
      </span>
    )
  }

  const submit = form.handleSubmit(async ({ phone }) => {
    const saved = await save.mutateAsync({ name: member.name, email: member.email, role: member.role, phone }).then(() => true, () => false)
    if (saved) setEditing(false)
  })

  return (
    <form onSubmit={submit} noValidate className="mt-2 flex flex-col gap-2">
      <Field label={t('Phone of {{name}}', { name: member.name })} htmlFor={field} error={error} hint={t('Leave it empty to remove the phone.')}>
        <Input id={field} type="tel" inputMode="tel" autoComplete="off" autoFocus aria-invalid={!!error} {...form.register('phone')} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>{t('Save')}</Button>
        <Button variant="ghost" onClick={() => setEditing(false)}>{t('Cancel')}</Button>
      </div>
    </form>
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
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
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
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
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
          </div>
        </div>
        {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={add.isPending || assign.isPending}>{t('Register')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
