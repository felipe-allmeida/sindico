import { ChatSimulator } from '../../components/features/conversations/ChatSimulator'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAdminCondos, useCreateCondo, useEnterCondo } from '../../api/queries'
import { errorMessage } from '../../api/client'
import type { AdminCondo } from '../../api/types'
import { session } from '../../app/session'
import { LogoutIcon } from '../../components/icons'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { Done, useDone } from '../../components/base/Done'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { PageHeader } from '../../components/composed/PageHeader'
import { Input } from '../../components/base/Input'
import { fullDate } from '../../lib/dates'
import { newCondoSchema, type NewCondoForm } from '../../lib/schemas'

/** The screen of the people who run the service: every building, a way in and a way to create one. */
export function AdminPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const condos = useAdminCondos()
  const enter = useEnterCondo()
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useDone(10000)

  function logout() {
    session.clear()
    client.clear()
    navigate('/login', { replace: true })
  }

  async function open(condo: AdminCondo) {
    const inside = await enter.mutateAsync(condo.id).catch(() => null)
    if (!inside) return
    session.enter(inside)
    client.clear()
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-full">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-rail px-4 py-3 text-rail-ink md:px-8">
        <div>
          <b className="block font-display text-title leading-tight">{t('Service administration')}</b>
          <span className="text-caption opacity-85">{t('Above every building')}</span>
        </div>
        <button type="button" onClick={logout} className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-rail-soft px-3 text-caption font-semibold hover:bg-rail-soft">
          <LogoutIcon width={16} height={16} /> {t('Sign out')}
        </button>
      </header>

      <main className="mx-auto flex max-w-[980px] flex-col gap-5 px-4 py-6 md:px-8 md:py-8">
        <PageHeader title={t('Buildings')} description={condos.data && t('{{count}} buildings', { count: condos.data.length })}>
          <div className="flex flex-wrap items-center gap-3">
            {notice && <Done>{notice}</Done>}
            {!adding && <Button onClick={() => { setAdding(true); setNotice(null) }}>{t('New building')}</Button>}
          </div>
        </PageHeader>

        {adding && <NewCondo onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was created. The manager signs in with the e-mail given.', { name })); setAdding(false) }} />}
        {enter.isError && <ErrorNote>{errorMessage(enter.error)}</ErrorNote>}

        {condos.isPending && <Loading />}
        {condos.isError && <ErrorNote>{errorMessage(condos.error)}</ErrorNote>}
        {condos.data?.length === 0 && <Card><p className="text-muted">{t('No building yet. Create the first one.')}</p></Card>}
        {condos.data && condos.data.length > 0 && (
          <ul className="flex flex-col gap-3">
            {condos.data.map((condo) => (
              <li key={condo.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card border border-line bg-surface p-5">
                <div className="min-w-[220px] flex-1">
                  <h2 className="truncate text-heading leading-tight">{condo.name}</h2>
                  <p className="text-small text-muted">
                    {condo.managers.length > 0 ? t('Manager: {{names}}', { names: condo.managers.join(', ') }) : t('No manager')}
                    {' · '}{t('since {{date}}', { date: fullDate(condo.createdAt.slice(0, 10)) })}
                  </p>
                </div>
                <dl className="flex gap-6 text-small">
                  <div><dt className="text-muted">{t('Units')}</dt><dd className="font-display text-heading font-bold leading-tight">{condo.units}</dd></div>
                  <div><dt className="text-muted">{t('People')}</dt><dd className="font-display text-heading font-bold leading-tight">{condo.people}</dd></div>
                </dl>
                <Button variant="ghost" disabled={enter.isPending} onClick={() => open(condo)} aria-label={t('Enter {{name}}', { name: condo.name })}>
                  {t('Enter')}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-caption text-muted">{t('Entering a building gives you the powers of its manager. Each entry is written to the access log of that building.')}</p>
        <ChatSimulator />
      </main>
    </div>
  )
}

function NewCondo({ onClose, onDone }: { onClose: () => void; onDone: (name: string) => void }) {
  const { t } = useTranslation()
  const create = useCreateCondo()
  const form = useForm<NewCondoForm>({
    resolver: zodResolver(newCondoSchema),
    defaultValues: { condoName: '', managerName: '', managerEmail: '' },
  })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const created = await create.mutateAsync(values).then(() => true, () => false)
    if (created) onDone(values.condoName)
  })

  return (
    <Card title={t('New building')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Name of the building')} htmlFor="condo-name" error={errors.condoName?.message}>
          <Input id="condo-name" autoComplete="off" autoFocus aria-invalid={!!errors.condoName} {...form.register('condoName')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Name of the manager')} htmlFor="manager-name" error={errors.managerName?.message}>
            <Input id="manager-name" autoComplete="off" aria-invalid={!!errors.managerName} {...form.register('managerName')} />
          </Field>
          <Field label={t('E-mail of the manager')} htmlFor="manager-email" error={errors.managerEmail?.message}
            hint={t('If this e-mail already has an account, the same person becomes the manager here too.')}>
            <Input id="manager-email" type="email" autoComplete="off" aria-invalid={!!errors.managerEmail} {...form.register('managerEmail')} />
          </Field>
        </div>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending}>{t('Create building')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
