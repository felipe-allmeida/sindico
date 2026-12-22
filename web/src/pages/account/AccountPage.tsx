import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type ReactElement, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useDevices, useEndDevice, useMe, useUpdateMe } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { useCurrentUser } from '../../app/session/me'
import { session } from '../../app/session/session'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Column } from '../../components/design-system/column/Column'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { ThemePicker } from '../../components/design-system/theme-picker/ThemePicker'
import { PasswordCard } from '../../components/features/account/PasswordCard'
import { legalPaths, privacyEmail } from '../../legal/paths'
import { useGoToCondo } from '../../layout/useGoToCondo'
import { useSignOut } from '../../layout/useSignOut'
import { fullDate, todayISO } from '../../lib/dates'
import { roleLabel } from '../../lib/labels'
import { phoneLabel } from '../../lib/phone'
import { accountSchema, type AccountForm } from '../../lib/schemas'

/** One line of the account: what it is, a short note under it and its state at the end. */
function Line({ title, note, end }: { title: ReactNode; note?: ReactNode; end?: ReactNode }): ReactElement {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, py: 1.25, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0, pt: 0 } }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
        {note && <Typography variant="caption" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{note}</Typography>}
      </Box>
      {end}
    </Box>
  )
}

/** The data of the person and the way to change the name and the phone of this building. */
function Profile(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const fresh = useMe()
  const save = useUpdateMe()
  const [editing, setEditing] = useState(false)
  const person = fresh.data ?? me
  const form = useForm<AccountForm>({ resolver: zodResolver(accountSchema), defaultValues: { name: '', phone: '' } })
  const errors = form.formState.errors
  const initials = person.name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join('')

  const submit = form.handleSubmit(async ({ name, phone }) => {
    const saved = await save.mutateAsync({ name, phone: phone || null }).then(() => true, () => false)
    if (saved) setEditing(false)
  })

  function edit() {
    form.reset({ name: person.name, phone: person.phone ? phoneLabel(person.phone) : '' })
    save.reset()
    setEditing(true)
  }

  return (
    <Card title={t('Personal data')} action={editing ? undefined : { label: t('Edit'), onClick: edit }}>
      {editing ? (
        <Box component="form" onSubmit={submit} noValidate sx={{ display: 'grid', gap: 1.5 }}>
          <Field label={t('Name')} htmlFor="account-name" error={errors.name?.message}>
            <Input id="account-name" autoComplete="name" aria-invalid={!!errors.name} {...form.register('name')} />
          </Field>
          <Field label={t('Phone on WhatsApp')} htmlFor="account-phone" error={errors.phone?.message} hint={t('Leave it empty to remove the phone.')}>
            <Input id="account-phone" type="tel" inputMode="tel" autoComplete="tel" aria-invalid={!!errors.phone} {...form.register('phone')} />
          </Field>
          {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{t('Save')}</Button>
            <Button variant="outlined" color="inherit" onClick={() => setEditing(false)}>{t('Cancel')}</Button>
          </Box>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box aria-hidden sx={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', bgcolor: 'primary.soft', color: 'primary.main', typography: 'heading' }}>{initials}</Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="title" component="p">{person.name}</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{roleLabel(person.role)} · {person.condoName}</Typography>
            </Box>
          </Box>
          <Box component="dl" sx={{ display: 'grid', gap: 1.25 }}>
            <Box><Typography component="dt" variant="caption" sx={{ color: 'text.secondary' }}>{t('E-mail')}</Typography><Typography component="dd" sx={{ overflowWrap: 'anywhere' }}>{person.email}</Typography></Box>
            <Box><Typography component="dt" variant="caption" sx={{ color: 'text.secondary' }}>{t('Phone on WhatsApp')}</Typography><Typography component="dd">{person.phone ? phoneLabel(person.phone) : t('Not registered')}</Typography></Box>
          </Box>
        </Box>
      )}
    </Card>
  )
}

/** The day of an instant in Brasília, such as 08/12/2026. */
const dayOf = (instant: string) => fullDate(todayISO(new Date(instant)))

/** The devices on which the person stays signed in to this building, each with the way to end it. */
function Devices(): ReactElement {
  const { t } = useTranslation()
  const devices = useDevices()
  const end = useEndDevice()
  const here = session.device()?.id

  function endDevice(id: string) {
    end.mutate(id, { onSuccess: () => { if (id === here) session.forget() } })
  }

  return (
    <Card title={t('Remembered devices')}>
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1 }}>
        {t('They open the panel without signing in again for 30 days. A new password ends them all.')}
      </Typography>
      {devices.isPending ? (
        <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>{t('Loading…')}</Typography>
      ) : devices.isError ? (
        <ErrorNote>{errorMessage(devices.error)}</ErrorNote>
      ) : devices.data.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('No device is remembered. Choose it when you sign in.')}</Typography>
      ) : devices.data.map((device) => {
        const name = device.name || t('Unnamed device')
        return (
          <Line key={device.id}
            title={<>{name}{device.id === here && <Box component="span" sx={{ ml: 1 }}><StatusTag tone="good">{t('This device')}</StatusTag></Box>}</>}
            note={t('Since {{since}} · until {{until}}', { since: dayOf(device.createdAt), until: dayOf(device.expiresAt) })}
            end={<Confirm as="link" label={t('End')} name={t('End {{name}}', { name })} yes={t('Yes, end it')}
              question={device.id === here ? t('This device will ask you to sign in.') : undefined}
              pending={end.isPending} onConfirm={() => endDevice(device.id)} />} />
        )
      })}
      {end.isError && <ErrorNote>{errorMessage(end.error)}</ErrorNote>}
    </Card>
  )
}

/**
 * The account of the person signed in: their data, the look of the site on this device, how they sign in, their password, the remembered devices and the buildings
 * they belong to, with the way out at the foot.
 */
export function AccountPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const fresh = useMe()
  const signOut = useSignOut()
  const person = fresh.data ?? me
  const { condos, go, isPending, error } = useGoToCondo()

  return (
    <Page>
      <PageHeader title={t('My account')} />
      <Row spacing={2}>
        <Column md={6} sx={{ display: 'grid', gap: 2, alignContent: 'start' }}>
          <Profile />
          <Card title={t('Appearance')}>
            <Line title={t('Theme')} note={t('Only on this device.')} end={<ThemePicker />} />
          </Card>
        </Column>
        <Column md={6} sx={{ display: 'grid', gap: 2, alignContent: 'start' }}>
          <Card title={t('How I sign in')}>
            <Line title={t('Code by e-mail')} note={person.email} end={<StatusTag tone="good">{t('On')}</StatusTag>} />
            <Line title={t('WhatsApp assistant')}
              note={person.phone ? t('It knows you by the phone {{phone}}.', { phone: phoneLabel(person.phone) }) : t('Without a phone it does not know who is talking.')}
              end={person.phone ? <StatusTag tone="good">{t('On')}</StatusTag> : <StatusTag tone="off">{t('No phone')}</StatusTag>} />
          </Card>
          <PasswordCard />
          <Devices />
          <Card title={t('My buildings')}>
            {condos.map(({ id, name, role }) => (
              <Line key={id} title={name} note={roleLabel(role)} end={id === person.condoId
                ? <StatusTag tone="off">{t('Current')}</StatusTag>
                : <Button variant="outlined" color="inherit" size="small" fullWidth={false} disabled={isPending} aria-label={t('Enter {{name}}', { name })} onClick={() => go(id)}>{t('Enter')}</Button>} />
            ))}
            {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}
          </Card>
          <Card title={t('Privacy and terms')}>
            <Line title={<Link href={legalPaths.privacy} underline="hover">{t('Privacy policy')}</Link>}
              note={t('Requests about your data: {{email}}', { email: privacyEmail })} />
            <Line title={<Link href={legalPaths.terms} underline="hover">{t('Terms of service')}</Link>} />
          </Card>
        </Column>
      </Row>
      <Box>
        <Button variant="outlined" color="inherit" fullWidth={false} onClick={signOut}>{t('Sign out of the account')}</Button>
      </Box>
    </Page>
  )
}
