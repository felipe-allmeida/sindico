import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link as RouterLink, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCreateProcurement, useProcurements } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Procurement } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Input } from '../../components/design-system/input/Input'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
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
      {me.can(Permission.FinanceWrite) && !opening && <Button variant="contained" onClick={() => setOpening(true)}>{t('New hiring')}</Button>}
      </PageHeader>

      {opening && <NewProcurement onClose={() => setOpening(false)} />}

      {procurements.isPending && <Loading />}
      {procurements.isError && <ErrorNote>{errorMessage(procurements.error)}</ErrorNote>}
      {procurements.data?.length === 0 && <EmptyState>{t('No hirings yet.')}</EmptyState>}
      {procurements.data && procurements.data.length > 0 && (
        <Card>
          <List dividers>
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
      <Box component={RouterLink} to={`/procurements/${procurement.id}`} sx={{
        mx: -1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, borderRadius: 1, px: 1, py: 0.5,
        color: 'inherit', textDecoration: 'none', '&:hover': { bgcolor: 'primary.soft' },
      }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{procurement.title}</Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {chosen ? t('Chosen: {{supplier}}, {{amount}}', { supplier: chosen.supplier, amount: formatCents(chosen.amountCents) }) : t('Gathering quotes')}
          </Typography>
        </Box>
        <QuotesBadge procurement={procurement} />
      </Box>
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
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('What is being hired or bought')} htmlFor="procurement-title" error={errors.title?.message}>
          <Input id="procurement-title" aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Details (optional)')} htmlFor="procurement-description" error={errors.description?.message}>
          <Textarea id="procurement-description" rows={3} aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Create hiring')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
