import { partLabel } from '../lib/labels'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAssignResident, useCreateUnits, useMembers, useRemoveResident, useUnits } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Member, type ResidentKind, type Unit } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, Done, ErrorNote, cx, Field, Loading, inputClass } from '../components/ui'
import { kindLabel, kinds, unitLabel } from '../lib/labels'
import { newUnitsSchema, type NewUnitsForm } from '../lib/schemas'
import { parseUnitNumbers } from '../lib/units'

export function UnitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canWrite = me.can(Permission.UnitsWrite)
  const units = useUnits()
  const members = useMembers(me.can(Permission.MembersRead))
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const blocks = new Map<string, Unit[]>()
  for (const unit of units.data ?? []) {
    const title = [unit.part ? partLabel(unit.part) : '', unit.block ? t('Block {{block}}', { block: unit.block }) : ''].filter(Boolean).join(' · ')
    blocks.set(title, [...(blocks.get(title) ?? []), unit])
  }
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Units')}</h1>
          {units.data && <p className="text-muted">{t('{{count}} units', { count: units.data.length })}</p>}
        </div>
        {canWrite && !adding && <Button onClick={() => { setAdding(true); setNotice(null) }}>{t('Add units')}</Button>}
      </header>

      {notice && <Done>{notice}</Done>}
      {adding && <NewUnits onClose={() => setAdding(false)} onDone={(text) => { setNotice(text); setAdding(false) }} />}

      {units.isPending && <Loading />}
      {units.isError && <ErrorNote>{errorMessage(units.error)}</ErrorNote>}
      {units.data?.length === 0 && !adding && <p className="text-muted">{t('No units registered yet.')}</p>}

      {[...blocks.entries()].map(([block, list]) => (
        <Card key={block} title={block || undefined}>
          <ul className="flex flex-col divide-y divide-line">
            {list.map((unit) => (
              <UnitRow key={unit.id} unit={unit} names={names} members={members.data ?? []} canWrite={canWrite} />
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}

function NewUnits({ onClose, onDone }: { onClose: () => void; onDone: (notice: string) => void }) {
  const { t } = useTranslation()
  const create = useCreateUnits()
  const form = useForm<NewUnitsForm>({ resolver: zodResolver(newUnitsSchema), defaultValues: { part: '', block: '', numbers: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async ({ part, block, numbers }) => {
    const result = await create.mutateAsync({ part, block, numbers: parseUnitNumbers(numbers) }).catch(() => null)
    if (!result) return
    const created = t('{{count}} units created.', { count: result.created })
    const skipped = result.alreadyExisting > 0 ? ' ' + t('{{count}} already existed.', { count: result.alreadyExisting }) : ''
    onDone(created + skipped)
  })

  return (
    <Card title={t('Add units')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Part of the building (optional)')} htmlFor="part" error={errors.part?.message}
          hint={t('For a building with more than one condo: Residencial, Comercial, Estacionamento. Leave empty in a single condo.')}>
          <input id="part" className={cx(inputClass, 'sm:max-w-[280px]')} aria-invalid={!!errors.part} {...form.register('part')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
          <Field label={t('Block (optional)')} htmlFor="block" error={errors.block?.message} hint={t('Leave empty in a single building.')}>
            <input id="block" className={inputClass} aria-invalid={!!errors.block} {...form.register('block')} />
          </Field>
          <Field label={t('Unit numbers')} htmlFor="numbers" error={errors.numbers?.message}
            hint={t('Separate with commas. 101-104 creates 101, 102, 103 and 104.')}>
            <textarea id="numbers" rows={2} className={inputClass} aria-invalid={!!errors.numbers}
              aria-describedby={errors.numbers ? 'numbers-error' : undefined} {...form.register('numbers')} />
          </Field>
        </div>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>{t('Create units')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}

function UnitRow({ unit, names, members, canWrite }: { unit: Unit; names: Map<string, string>; members: Member[]; canWrite: boolean }) {
  const { t } = useTranslation()
  const assign = useAssignResident()
  const remove = useRemoveResident()
  const [linking, setLinking] = useState(false)
  const [userId, setUserId] = useState('')
  const [kind, setKind] = useState<ResidentKind>('Owner')
  const label = unitLabel(unit)
  const linked = new Set(unit.residents.map((r) => r.userId))
  const available = members.filter((m) => !linked.has(m.userId))
  const failure = assign.error ?? remove.error

  async function link() {
    if (!userId) return
    const ok = await assign.mutateAsync({ unitId: unit.id, userId, kind }).then(() => true, () => false)
    if (ok) { setLinking(false); setUserId('') }
  }

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <b className="w-20 font-display text-[19px]">{unit.number}</b>
        <ul className="flex min-w-0 flex-1 flex-wrap gap-2">
          {unit.residents.length === 0 && <li className="text-muted">{t('Nobody linked')}</li>}
          {unit.residents.map((r) => {
            const name = names.get(r.userId) ?? t('Person')
            return (
              <li key={r.userId} className="inline-flex items-center gap-2 rounded-full border border-line py-1 pl-3 pr-1.5 text-[14.5px]">
                <span><b className="font-semibold">{name}</b> <span className="text-muted">· {kindLabel(r.kind)}</span></span>
                {canWrite && (
                  <button type="button" disabled={remove.isPending}
                    aria-label={t('Remove {{name}} from unit {{unit}}', { name, unit: label })}
                    onClick={() => remove.mutate({ unitId: unit.id, userId: r.userId })}
                    className="grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger">×</button>
                )}
              </li>
            )
          })}
        </ul>
        {canWrite && !linking && (
          <Button variant="ghost" className="!px-3 !py-1 !text-[14px]" onClick={() => setLinking(true)}
            aria-label={t('Link a person to unit {{unit}}', { unit: label })}>{t('Link person')}</Button>
        )}
      </div>

      {linking && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-paper p-3">
          {available.length === 0 ? (
            <p className="flex-1 text-muted">{t('Everyone registered is already linked to this unit. Register the person on the People screen first.')}</p>
          ) : (
            <>
              <Field label={t('Person')} htmlFor={`person-${unit.id}`}>
                <select id={`person-${unit.id}`} className={inputClass} value={userId} onChange={(e) => setUserId(e.target.value)}>
                  <option value="">{t('Choose…')}</option>
                  {available.map((m) => <option key={m.userId} value={m.userId}>{m.name}</option>)}
                </select>
              </Field>
              <Field label={t('Relation to the unit')} htmlFor={`kind-${unit.id}`}>
                <select id={`kind-${unit.id}`} className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as ResidentKind)}>
                  {kinds.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}
                </select>
              </Field>
              <Button onClick={link} disabled={!userId || assign.isPending}>{t('Link')}</Button>
            </>
          )}
          <Button variant="ghost" onClick={() => setLinking(false)}>{t('Cancel')}</Button>
        </div>
      )}
      {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
    </li>
  )
}
