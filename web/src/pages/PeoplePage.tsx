import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddMember, useAssignResident, useMembers, useUnits } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type ResidentKind, type Role } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Avatar, Button, Card, Done, ErrorNote, Field, Loading, Tag, inputClass } from '../components/ui'
import { grantableRoles, kindLabel, kinds, roleLabel, unitLabel } from '../lib/labels'
import { phoneLabel } from '../lib/phone'
import { newPersonSchema, phoneSchema, type NewPersonForm, type PhoneForm } from '../lib/schemas'
import type { Member } from '../api/types'

export function PeoplePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canManage = me.can(Permission.MembersManage)
  const members = useMembers()
  const units = useUnits(me.can(Permission.UnitsRead))
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('People')}</h1>
          {members.data && <p className="text-muted">{t('{{count}} people', { count: members.data.length })}</p>}
        </div>
        {canManage && !adding && <Button onClick={() => { setAdding(true); setNotice(null) }}>{t('Add person')}</Button>}
      </header>

      {notice && <Done>{notice}</Done>}
      {adding && <NewPerson onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was registered.', { name })); setAdding(false) }} />}

      {members.isPending && <Loading />}
      {members.isError && <ErrorNote>{errorMessage(members.error)}</ErrorNote>}
      {members.data && (
        <Card>
          <ul className="flex flex-col divide-y divide-line">
            {members.data.map((m) => (
              <li key={m.userId} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <Avatar name={m.name} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-semibold">{m.name}</b>
                  <span className="block truncate text-[13.5px] text-muted">{m.email}</span>
                  <PhoneLine member={m} canManage={canManage} />
                </span>
                {(unitsOf.get(m.userId) ?? []).map((label) => <Tag key={label}>{label}</Tag>)}
                <span className="w-36 text-right text-[14px] text-muted">{roleLabel(m.role)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-[13.5px] text-muted">{t('Each person signs in with a code sent to this e-mail. Residents do not see this list.')}</p>
      <p className="text-[13.5px] text-muted">{t('The phone is what recognizes the person on WhatsApp. A number that is not registered here sees nothing of the building.')}</p>
    </div>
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
      <span className="flex flex-wrap items-center gap-x-3 text-[13.5px] text-muted">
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
        <input id={field} type="tel" inputMode="tel" autoComplete="off" autoFocus className={inputClass} aria-invalid={!!error} {...form.register('phone')} />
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
            <input id="name" className={inputClass} autoComplete="off" aria-invalid={!!errors.name} {...form.register('name')} />
          </Field>
          <Field label={t('E-mail')} htmlFor="person-email" error={errors.email?.message}>
            <input id="person-email" type="email" autoComplete="off" className={inputClass} aria-invalid={!!errors.email} {...form.register('email')} />
          </Field>
          <Field label={t('Role')} htmlFor="role">
            <select id="role" className={inputClass} {...form.register('role')}>
              {roles.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </select>
          </Field>
          <Field label={t('Phone with WhatsApp (optional)')} htmlFor="person-phone" error={errors.phone?.message}>
            <input id="person-phone" type="tel" inputMode="tel" autoComplete="off" className={inputClass} aria-invalid={!!errors.phone} {...form.register('phone')} />
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <Field label={t('Unit (optional)')} htmlFor="unit">
              <select id="unit" className={inputClass} {...form.register('unitId')}>
                <option value="">{t('None')}</option>
                {(units.data ?? []).map((u) => <option key={u.id} value={u.id}>{unitLabel(u)}</option>)}
              </select>
            </Field>
            <Field label={t('Relation to the unit')} htmlFor="kind">
              <select id="kind" className={inputClass} {...form.register('kind')}>
                {kinds.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}
              </select>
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
