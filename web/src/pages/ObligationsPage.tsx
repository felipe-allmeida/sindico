import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCancelObligation, useCompleteObligation, useCreateObligation, useObligations } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Obligation, type ObligationCategory } from '../api/types'
import { useCurrentUser } from '../app/me'
import { FileField, FileLink } from '../components/files'
import { Button, Card, ErrorNote, Field, Loading, Tag, cx, inputClass } from '../components/ui'
import { fullDate, todayISO } from '../lib/dates'
import { obligationCategories, obligationCategoryLabel, obligationLabel, obligationTone, recurrenceLabel, recurrences } from '../lib/labels'
import {
  completionSchema, newObligationSchema, reasonSchema, type CompletionForm, type NewObligationForm, type ReasonForm,
} from '../lib/schemas'

export function ObligationsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [adding, setAdding] = useState(false)
  const obligations = useObligations()
  const open = obligations.data?.items.filter((o) => o.state !== 'Closed') ?? []
  const closed = obligations.data?.items.filter((o) => o.state === 'Closed') ?? []

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Obligations')}</h1>
          <p className="text-muted">{t('Permits, reports, insurance and maintenance of the building, with the date each one is due. Everyone in the building sees this screen.')}</p>
        </div>
        {writes && !adding && <Button onClick={() => setAdding(true)}>{t('Add obligation')}</Button>}
      </header>

      {adding && <NewObligation onClose={() => setAdding(false)} />}

      {obligations.isPending && <Loading />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}
      {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
      {open.length > 0 && (
        <Card>
          <ul className="flex flex-col divide-y divide-line">
            {open.map((o) => <ObligationRow key={o.id} obligation={o} writes={writes} />)}
          </ul>
        </Card>
      )}
      {closed.length > 0 && (
        <Card title={t('Closed')}>
          <ul className="flex flex-col divide-y divide-line">
            {closed.map((o) => <ObligationRow key={o.id} obligation={o} writes={false} />)}
          </ul>
        </Card>
      )}
    </div>
  )
}

/** How the open obligations stand, in words: all up to date, or how many are overdue and due soon. */
export function ObligationsLine({ open, overdue, dueSoon }: { open: number; overdue: number; dueSoon: number }) {
  const { t } = useTranslation()
  if (open === 0) return <p className="text-muted">{t('No obligations registered yet.')}</p>
  return (
    <p>
      {overdue === 0
        ? <b className="font-semibold">{t('Nothing overdue among {{count}} obligations.', { count: open })}</b>
        : <b className="font-semibold text-danger">{t('{{count}} obligations overdue.', { count: overdue })}</b>}{' '}
      {dueSoon > 0 && <span className="text-muted">{t('{{count}} due in the next 30 days.', { count: dueSoon })}</span>}
    </p>
  )
}

const tone = {
  good: 'bg-accent-soft text-accent',
  wait: 'bg-flag-soft text-flag',
  bad: 'bg-danger-soft text-danger',
  off: 'border border-line text-muted',
}

function ObligationRow({ obligation, writes }: { obligation: Obligation; writes: boolean }) {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'done' | 'cancel'>('none')
  const last = obligation.completions[0]

  return (
    <li className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1 basis-56">
          <b className="block font-semibold">{obligation.title}</b>
          <span className="flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
            <Tag>{obligationCategoryLabel(obligation.category)}</Tag>
            <span>{recurrenceLabel(obligation.recurrenceMonths)}</span>
          </span>
        </span>
        <span className={cx('whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13.5px] font-semibold', tone[obligationTone(obligation.state)])}>
          {obligationLabel(obligation)}
        </span>
      </div>

      {obligation.notes && <p className="whitespace-pre-wrap text-[14px] text-muted">{obligation.notes}</p>}
      {obligation.cancelReason && <p className="text-[14px] text-muted">{t('Cancelled: {{reason}}', { reason: obligation.cancelReason })}</p>}
      {last && (
        <p className="flex flex-wrap items-baseline gap-x-3 text-[14px] text-muted">
          <span>
            {last.onTime
              ? t('Last done on {{date}}, on time.', { date: fullDate(last.doneOn) })
              : t('Last done on {{date}}, after the due date.', { date: fullDate(last.doneOn) })}
            {last.note && ` ${last.note}`}
          </span>
          {last.documentId && <FileLink path={`/building/documents/${last.documentId}/file`}>{t('See proof')}</FileLink>}
        </p>
      )}

      {writes && action === 'none' && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
          <button type="button" onClick={() => setAction('done')} className="font-semibold text-accent underline underline-offset-4">{t('Mark as done')}</button>
          <button type="button" onClick={() => setAction('cancel')} className="text-muted underline underline-offset-4">{t('It no longer applies')}</button>
        </div>
      )}
      {action === 'done' && <DoneForm obligation={obligation} onClose={() => setAction('none')} />}
      {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
    </li>
  )
}

function DoneForm({ obligation, onClose }: { obligation: Obligation; onClose: () => void }) {
  const { t } = useTranslation()
  const complete = useCompleteObligation()
  const [file, setFile] = useState<File | null>(null)
  const form = useForm<CompletionForm>({ resolver: zodResolver(completionSchema), defaultValues: { doneOn: todayISO(), note: '' } })
  const errors = form.formState.errors
  const id = obligation.id

  const submit = form.handleSubmit(async ({ doneOn, note }) => {
    const proof = file ? { file, title: `${obligation.title} (${fullDate(doneOn)})`.slice(0, 120) } : null
    const ok = await complete.mutateAsync({ id, doneOn, note, proof }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-lg border border-line p-3">
      <div className="grid gap-3 sm:grid-cols-[170px_minmax(0,1fr)]">
        <Field label={t('Done on')} htmlFor={`done-on-${id}`} error={errors.doneOn?.message}>
          <input id={`done-on-${id}`} type="date" max={todayISO()} className={inputClass} aria-invalid={!!errors.doneOn} {...form.register('doneOn')} />
        </Field>
        <Field label={t('Note (optional)')} htmlFor={`done-note-${id}`} error={errors.note?.message}>
          <input id={`done-note-${id}`} className={inputClass} aria-invalid={!!errors.note} {...form.register('note')} />
        </Field>
      </div>
      <Field label={t('Proof (optional)')} htmlFor={`done-file-${id}`}
        hint={t('PDF or photo, up to 10 MB. It is also saved in Documents, under permits and reports.')}>
        <FileField id={`done-file-${id}`} onChange={setFile} />
      </Field>
      <p className="text-[13.5px] text-muted">
        {obligation.recurrenceMonths > 0
          ? t('The next due date is counted from the day it was done.')
          : t('This obligation happens once, so it will be closed.')}
      </p>
      {complete.isError && <ErrorNote>{errorMessage(complete.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" disabled={complete.isPending}>{complete.isPending ? t('Sending…') : t('Mark as done')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function CancelForm({ obligation, onClose }: { obligation: Obligation; onClose: () => void }) {
  const { t } = useTranslation()
  const cancel = useCancelObligation()
  const form = useForm<ReasonForm>({ resolver: zodResolver(reasonSchema), defaultValues: { reason: '' } })
  const error = form.formState.errors.reason?.message
  const id = `cancel-${obligation.id}`

  const submit = form.handleSubmit(async ({ reason }) => {
    const ok = await cancel.mutateAsync({ id: obligation.id, reason }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <Field label={t('Why this obligation no longer applies')} htmlFor={id} error={error}
        hint={t('It moves to the closed list with this reason.')}>
        <input id={id} className={inputClass} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={cancel.isPending}>{t('Close obligation')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Keep it')}</Button>
      </div>
    </form>
  )
}

function NewObligation({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const create = useCreateObligation()
  const form = useForm<NewObligationForm>({
    resolver: zodResolver(newObligationSchema),
    defaultValues: { title: '', category: 'Inspection', dueDate: '', recurrenceMonths: '12', notes: '' },
  })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const ok = await create.mutateAsync({
      title: values.title, category: values.category as ObligationCategory, dueDate: values.dueDate,
      recurrenceMonths: Number(values.recurrenceMonths), notes: values.notes,
    }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Add obligation')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('What must be done')} htmlFor="obligation-title" error={errors.title?.message}
          hint={t('For example: elevator report, fire department permit, building insurance.')}>
          <input id="obligation-title" className={inputClass} aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('Category')} htmlFor="obligation-category">
            <select id="obligation-category" className={inputClass} {...form.register('category')}>
              {obligationCategories.map((c) => <option key={c} value={c}>{obligationCategoryLabel(c)}</option>)}
            </select>
          </Field>
          <Field label={t('Due date')} htmlFor="obligation-due" error={errors.dueDate?.message}>
            <input id="obligation-due" type="date" className={inputClass} aria-invalid={!!errors.dueDate} {...form.register('dueDate')} />
          </Field>
          <Field label={t('Repeats')} htmlFor="obligation-recurrence">
            <select id="obligation-recurrence" className={inputClass} {...form.register('recurrenceMonths')}>
              {recurrences.map((m) => <option key={m} value={m}>{recurrenceLabel(m)}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t('Notes (optional)')} htmlFor="obligation-notes" error={errors.notes?.message}>
          <textarea id="obligation-notes" rows={2} className={inputClass} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>{t('Save obligation')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
