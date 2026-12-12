import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCreateProcurement, useProcurements } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Procurement } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { PageHeader } from '../../components/composed/PageHeader'
import { List, ListItem } from '../../components/base/List'
import { Input } from '../../components/base/Input'
import { Textarea } from '../../components/base/Textarea'
import { EmptyState } from '../../components/composed/EmptyState'
import { Page } from '../../components/base/Page'
import { formatCents } from '../../lib/money'
import { newProcurementSchema, type NewProcurementForm } from '../../lib/schemas'
import { QuotesBadge } from '../../components/features/procurements/QuotesBadge'

export function ProcurementsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [opening, setOpening] = useState(false)
  const procurements = useProcurements()

  return (
    <Page>
      <PageHeader title={t('Hirings')} description={t('Each hiring shows the three quotes gathered and why one was chosen. Everyone in the building sees this screen.')}>
      {me.can(Permission.FinanceWrite) && !opening && <Button onClick={() => setOpening(true)}>{t('New hiring')}</Button>}
      </PageHeader>

      {opening && <NewProcurement onClose={() => setOpening(false)} />}

      {procurements.isPending && <Loading />}
      {procurements.isError && <ErrorNote>{errorMessage(procurements.error)}</ErrorNote>}
      {procurements.data?.length === 0 && <EmptyState>{t('No hirings yet.')}</EmptyState>}
      {procurements.data && procurements.data.length > 0 && (
        <Card>
          <List>
            {procurements.data.map((p) => <ProcurementRow key={p.id} procurement={p} />)}
          </List>
        </Card>
      )}
    </Page>
  )
}

function ProcurementRow({ procurement }: { procurement: Procurement }) {
  const { t } = useTranslation()
  const chosen = procurement.quotes.find((q) => q.id === procurement.chosenQuoteId)
  return (
    <ListItem>
      <Link to={`/procurements/${procurement.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-field px-2 py-1 hover:bg-accent-soft">
        <span className="min-w-0 flex-1 basis-56">
          <b className="block truncate font-semibold">{procurement.title}</b>
          <span className="text-caption text-muted">
            {chosen ? t('Chosen: {{supplier}}, {{amount}}', { supplier: chosen.supplier, amount: formatCents(chosen.amountCents) }) : t('Gathering quotes')}
          </span>
        </span>
        <QuotesBadge procurement={procurement} />
      </Link>
    </ListItem>
  )
}

function NewProcurement({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const create = useCreateProcurement()
  const form = useForm<NewProcurementForm>({ resolver: zodResolver(newProcurementSchema), defaultValues: { title: '', description: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const created = await create.mutateAsync(values).catch(() => null)
    if (created) navigate(`/procurements/${created.id}`)
  })

  return (
    <Card title={t('New hiring')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('What is being hired or bought')} htmlFor="procurement-title" error={errors.title?.message}>
          <Input id="procurement-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Details (optional)')} htmlFor="procurement-description" error={errors.description?.message}>
          <Textarea id="procurement-description" rows={3} aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>{t('Create hiring')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
