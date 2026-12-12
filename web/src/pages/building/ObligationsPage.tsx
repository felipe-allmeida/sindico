import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCancelObligation, useCompleteObligation, useCreateObligation, useObligations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Obligation, type ObligationCategory } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileField } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { Tag } from '../../components/base/Tag'
import { PageHeader } from '../../components/composed/PageHeader'
import { List, ListItem } from '../../components/base/List'
import { StatusTag } from '../../components/base/StatusTag'
import { Input } from '../../components/base/Input'
import { Select } from '../../components/base/Select'
import { Textarea } from '../../components/base/Textarea'
import { Page } from '../../components/base/Page'
import { fullDate, todayISO } from '../../lib/dates'
import { obligationCategories, obligationCategoryLabel, obligationLabel, obligationTone, recurrenceLabel, recurrences } from '../../lib/labels'
import {
  completionSchema, newObligationSchema, reasonSchema, type CompletionForm, type NewObligationForm, type ReasonForm,
} from '../../lib/schemas'
import { ObligationsLine } from '../../components/features/building/ObligationsLine'

export function ObligationsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [adding, setAdding] = useState(false)
  const obligations = useObligations()
  const open = obligations.data?.items.filter((o) => o.state !== 'Closed') ?? []
  const closed = obligations.data?.items.filter((o) => o.state === 'Closed') ?? []

  return (
    <Page>
      <PageHeader title={t('Obligations')} description={t('Permits, reports, insurance and maintenance of the building, with the date each one is due. Everyone in the building sees this screen.')}>
      {writes && !adding && <Button onClick={() => setAdding(true)}>{t('Add obligation')}</Button>}
      </PageHeader>

      {adding && <NewObligation onClose={() => setAdding(false)} />}

      {obligations.isPending && <Loading />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}
      {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
      {open.length > 0 && (
        <Card>
          <List>
            {open.map((o) => <ObligationRow key={o.id} obligation={o} writes={writes} />)}
          </List>
        </Card>
      )}
      {closed.length > 0 && (
        <Card title={t('Closed')}>
          <List>
            {closed.map((o) => <ObligationRow key={o.id} obligation={o} writes={false} />)}
          </List>
        </Card>
      )}
    </Page>
  )
}

function ObligationRow({ obligation, writes }: { obligation: Obligation; writes: boolean }) {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'done' | 'cancel'>('none')
  const last = obligation.completions[0]

  return (
    <ListItem className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1 basis-56">
          <b className="block font-semibold">{obligation.title}</b>
          <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
            <Tag>{obligationCategoryLabel(obligation.category)}</Tag>
            <span>{recurrenceLabel(obligation.recurrenceMonths)}</span>
          </span>
        </span>
        <StatusTag tone={obligationTone(obligation.state)}>
          {obligationLabel(obligation)}
        </StatusTag>
      </div>

      {obligation.notes && <p className="whitespace-pre-wrap text-small text-muted">{obligation.notes}</p>}
      {obligation.cancelReason && <p className="text-small text-muted">{t('Cancelled: {{reason}}', { reason: obligation.cancelReason })}</p>}
      {last && (
        <p className="flex flex-wrap items-baseline gap-x-3 text-small text-muted">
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
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-small">
          <button type="button" onClick={() => setAction('done')} className="font-semibold text-accent underline underline-offset-4">{t('Mark as done')}</button>
          <button type="button" onClick={() => setAction('cancel')} className="text-muted underline underline-offset-4">{t('It no longer applies')}</button>
        </div>
      )}
      {action === 'done' && <DoneForm obligation={obligation} onClose={() => setAction('none')} />}
      {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
    </ListItem>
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-field border border-line p-3">
      <div className="grid gap-3 sm:grid-cols-[170px_minmax(0,1fr)]">
        <Field label={t('Done on')} htmlFor={`done-on-${id}`} error={errors.doneOn?.message}>
          <Input id={`done-on-${id}`} type="date" max={todayISO()} aria-invalid={!!errors.doneOn} {...form.register('doneOn')} />
        </Field>
        <Field label={t('Note (optional)')} htmlFor={`done-note-${id}`} error={errors.note?.message}>
          <Input id={`done-note-${id}`} aria-invalid={!!errors.note} {...form.register('note')} />
        </Field>
      </div>
      <Field label={t('Proof (optional)')} htmlFor={`done-file-${id}`}
        hint={t('PDF or photo, up to 10 MB. It is also saved in Documents, under permits and reports.')}>
        <FileField id={`done-file-${id}`} onChange={setFile} />
      </Field>
      <p className="text-caption text-muted">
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-field border border-line p-3">
      <Field label={t('Why this obligation no longer applies')} htmlFor={id} error={error}
        hint={t('It moves to the closed list with this reason.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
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
          <Input id="obligation-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('Category')} htmlFor="obligation-category">
            <Select id="obligation-category" {...form.register('category')}>
              {obligationCategories.map((c) => <option key={c} value={c}>{obligationCategoryLabel(c)}</option>)}
            </Select>
          </Field>
          <Field label={t('Due date')} htmlFor="obligation-due" error={errors.dueDate?.message}>
            <Input id="obligation-due" type="date" aria-invalid={!!errors.dueDate} {...form.register('dueDate')} />
          </Field>
          <Field label={t('Repeats')} htmlFor="obligation-recurrence">
            <Select id="obligation-recurrence" {...form.register('recurrenceMonths')}>
              {recurrences.map((m) => <option key={m} value={m}>{recurrenceLabel(m)}</option>)}
            </Select>
          </Field>
        </div>
        <Field label={t('Notes (optional)')} htmlFor="obligation-notes" error={errors.notes?.message}>
          <Textarea id="obligation-notes" rows={2} aria-invalid={!!errors.notes} {...form.register('notes')} />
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
