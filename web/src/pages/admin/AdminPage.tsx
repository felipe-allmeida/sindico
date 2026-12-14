import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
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
import { session } from '../../app/session/session'
import { Icon } from '../../components/design-system/icon/Icon'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Input } from '../../components/design-system/input/Input'
import { fullDate } from '../../lib/dates'
import { newCondoSchema, type NewCondoForm } from '../../lib/schemas'

/** A number counted in a building, large under its name. */
const countSx = { fontWeight: 700, lineHeight: 1.25 } as const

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
    <Box sx={{ minHeight: '100%' }}>
      <Box component="header" sx={{
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5,
        bgcolor: 'rail.main', color: 'rail.contrastText', px: { xs: 2, md: 4 }, py: 1.5,
      }}>
        <div>
          <Typography component="b" variant="title" sx={{ display: 'block', lineHeight: 1.25 }}>{t('Service administration')}</Typography>
          <Typography component="span" variant="caption" sx={{ opacity: 0.85 }}>{t('Above every building')}</Typography>
        </div>
        <ButtonBase type="button" onClick={logout}
          sx={{ display: 'flex', minHeight: 40, alignItems: 'center', gap: 0.75, borderRadius: 999, border: 1, borderColor: 'rail.soft', px: 1.5, typography: 'caption', fontWeight: 600, '&:hover': { bgcolor: 'rail.soft' } }}>
          <Icon name="Logout" size={16} /> {t('Sign out')}
        </ButtonBase>
      </Box>

      <Box component="main" sx={{ mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 980, px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } }}>
        <PageHeader title={t('Buildings')} description={condos.data && t('{{count}} buildings', { count: condos.data.length })}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            {notice && <Done>{notice}</Done>}
            {!adding && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('New building')}</Button>}
          </Box>
        </PageHeader>

        {adding && <NewCondo onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was created. The manager signs in with the e-mail given.', { name })); setAdding(false) }} />}
        {enter.isError && <ErrorNote>{errorMessage(enter.error)}</ErrorNote>}

        {condos.isPending && <Loading />}
        {condos.isError && <ErrorNote>{errorMessage(condos.error)}</ErrorNote>}
        {condos.data?.length === 0 && <Card><Typography sx={{ color: 'text.secondary' }}>{t('No building yet. Create the first one.')}</Typography></Card>}
        {condos.data && condos.data.length > 0 && (
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {condos.data.map((condo) => (
              <Box component="li" key={condo.id} sx={{
                display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 3, rowGap: 1.5,
                borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2.5,
              }}>
                <Box sx={{ minWidth: 220, flex: 1 }}>
                  <Typography variant="heading" component="h2" noWrap sx={{ lineHeight: 1.25 }}>{condo.name}</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {condo.managers.length > 0 ? t('Manager: {{names}}', { names: condo.managers.join(', ') }) : t('No manager')}
                    {' · '}{t('since {{date}}', { date: fullDate(condo.createdAt.slice(0, 10)) })}
                  </Typography>
                </Box>
                <Box component="dl" sx={{ m: 0, display: 'flex', gap: 3, typography: 'body2' }}>
                  <div>
                    <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Units')}</Box>
                    <Typography component="dd" variant="heading" sx={countSx}>{condo.units}</Typography>
                  </div>
                  <div>
                    <Box component="dt" sx={{ color: 'text.secondary' }}>{t('People')}</Box>
                    <Typography component="dd" variant="heading" sx={countSx}>{condo.people}</Typography>
                  </div>
                </Box>
                <Button variant="outlined" color="inherit" disabled={enter.isPending} onClick={() => open(condo)} aria-label={t('Enter {{name}}', { name: condo.name })}>
                  {t('Enter')}
                </Button>
              </Box>
            ))}
          </Box>
        )}
        <Typography component="p" variant="caption" sx={{ color: 'text.secondary' }}>{t('Entering a building gives you the powers of its manager. Each entry is written to the access log of that building.')}</Typography>
        <ChatSimulator />
      </Box>
    </Box>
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
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Name of the building')} htmlFor="condo-name" error={errors.condoName?.message}>
          <Input id="condo-name" autoComplete="off" autoFocus aria-invalid={!!errors.condoName} {...form.register('condoName')} />
        </Field>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
          <Field label={t('Name of the manager')} htmlFor="manager-name" error={errors.managerName?.message}>
            <Input id="manager-name" autoComplete="off" aria-invalid={!!errors.managerName} {...form.register('managerName')} />
          </Field>
          <Field label={t('E-mail of the manager')} htmlFor="manager-email" error={errors.managerEmail?.message}
            hint={t('If this e-mail already has an account, the same person becomes the manager here too.')}>
            <Input id="manager-email" type="email" autoComplete="off" aria-invalid={!!errors.managerEmail} {...form.register('managerEmail')} />
          </Field>
        </Box>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Create building')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
