import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCancelObligation, useCompleteObligation, useCreateObligation, useObligations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Obligation, type ObligationCategory } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { FileField } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { Tag } from '../../components/design-system/tag/Tag'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Input } from '../../components/design-system/input/Input'
import { Select } from '../../components/design-system/select/Select'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Page } from '../../components/design-system/page/Page'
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
      {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add obligation')}</Button>}
      </PageHeader>

      {adding && <NewObligation onClose={() => setAdding(false)} />}

      {obligations.isPending && <Loading />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}
      {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
      {open.length > 0 && (
        <Card>
          <List dividers>
            {open.map((o) => <ObligationRow key={o.id} obligation={o} writes={writes} />)}
          </List>
        </Card>
      )}
      {closed.length > 0 && (
        <Card title={t('Closed')}>
          <List dividers>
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
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{obligation.title}</Box>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
            <Tag>{obligationCategoryLabel(obligation.category)}</Tag>
            <span>{recurrenceLabel(obligation.recurrenceMonths)}</span>
          </Box>
        </Box>
        <StatusTag tone={obligationTone(obligation.state)}>
          {obligationLabel(obligation)}
        </StatusTag>
      </Box>

      {obligation.notes && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{obligation.notes}</Typography>}
      {obligation.cancelReason && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Cancelled: {{reason}}', { reason: obligation.cancelReason })}</Typography>}
      {last && (
        <Typography variant="body2" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, color: 'text.secondary' }}>
          <span>
            {last.onTime
              ? t('Last done on {{date}}, on time.', { date: fullDate(last.doneOn) })
              : t('Last done on {{date}}, after the due date.', { date: fullDate(last.doneOn) })}
            {last.note && ` ${last.note}`}
          </span>
          {last.documentId && <FileLink path={`/building/documents/${last.documentId}/file`}>{t('See proof')}</FileLink>}
        </Typography>
      )}

      {writes && action === 'none' && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
          <Link component="button" type="button" onClick={() => setAction('done')} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('Mark as done')}</Link>
          <Link component="button" type="button" onClick={() => setAction('cancel')} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('It no longer applies')}</Link>
        </Box>
      )}
      {action === 'done' && <DoneForm obligation={obligation} onClose={() => setAction('none')} />}
      {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
    </Box></ListItem>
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
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: '170px minmax(0, 1fr)' } }}>
        <Field label={t('Done on')} htmlFor={`done-on-${id}`} error={errors.doneOn?.message}>
          <Input id={`done-on-${id}`} type="date" max={todayISO()} aria-invalid={!!errors.doneOn} {...form.register('doneOn')} />
        </Field>
        <Field label={t('Note (optional)')} htmlFor={`done-note-${id}`} error={errors.note?.message}>
          <Input id={`done-note-${id}`} aria-invalid={!!errors.note} {...form.register('note')} />
        </Field>
      </Box>
      <Field label={t('Proof (optional)')} htmlFor={`done-file-${id}`}
        hint={t('PDF or photo, up to 10 MB. It is also saved in Documents, under permits and reports.')}>
        <FileField id={`done-file-${id}`} onChange={setFile} />
      </Field>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
        {obligation.recurrenceMonths > 0
          ? t('The next due date is counted from the day it was done.')
          : t('This obligation happens once, so it will be closed.')}
      </Typography>
      {complete.isError && <ErrorNote>{errorMessage(complete.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={complete.isPending}>{complete.isPending ? t('Sending…') : t('Mark as done')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Stack>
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
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Field label={t('Why this obligation no longer applies')} htmlFor={id} error={error}
        hint={t('It moves to the closed list with this reason.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" fullWidth={false} variant="outlined" color="error" disabled={cancel.isPending}>{t('Close obligation')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Keep it')}</Button>
      </Box>
    </Stack>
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
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Field label={t('What must be done')} htmlFor="obligation-title" error={errors.title?.message}
          hint={t('For example: elevator report, fire department permit, building insurance.')}>
          <Input id="obligation-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(3, minmax(0, 1fr))' } }}>
          <Controller control={form.control} name="category" render={({ field }) => (
            <Select id="obligation-category" label={t('Category')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
              options={obligationCategories.map((c) => ({ value: c, label: obligationCategoryLabel(c) }))} />
          )} />
          <Field label={t('Due date')} htmlFor="obligation-due" error={errors.dueDate?.message}>
            <Input id="obligation-due" type="date" aria-invalid={!!errors.dueDate} {...form.register('dueDate')} />
          </Field>
          <Controller control={form.control} name="recurrenceMonths" render={({ field }) => (
            <Select id="obligation-recurrence" label={t('Repeats')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
              options={recurrences.map((m) => ({ value: String(m), label: recurrenceLabel(m) }))} />
          )} />
        </Box>
        <Field label={t('Notes (optional)')} htmlFor="obligation-notes" error={errors.notes?.message}>
          <Textarea id="obligation-notes" rows={2} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Save obligation')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
