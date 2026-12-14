import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddMember } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { phoneLabel } from '../../../lib/phone'
import { phoneSchema, type PhoneForm } from '../../../lib/schemas'
import type { Member } from '../../../api/types'

type PhoneLineProps = {
  member: Member
  canManage: boolean
}

/** The phone of a person and, for who manages people, the way to set, change or remove it. */
export function PhoneLine({ member, canManage }: PhoneLineProps): ReactElement {
  const { t } = useTranslation()
  const save = useAddMember()
  const [editing, setEditing] = useState(false)
  const form = useForm<PhoneForm>({ resolver: zodResolver(phoneSchema), defaultValues: { phone: '' } })
  const error = form.formState.errors.phone?.message
  const field = `phone-${member.userId}`

  if (!editing) {
    return (
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, typography: 'caption', color: 'text.secondary' }}>
        <span>{member.phone ? phoneLabel(member.phone) : t('No phone')}</span>
        {canManage && (
          <Link component="button" type="button" sx={{ textUnderlineOffset: 4 }}
            aria-label={t('Change the phone of {{name}}', { name: member.name })}
            onClick={() => { form.reset({ phone: member.phone ? phoneLabel(member.phone) : '' }); save.reset(); setEditing(true) }}>
            {member.phone ? t('Change') : t('Add phone')}
          </Link>
        )}
      </Box>
    )
  }

  const submit = form.handleSubmit(async ({ phone }) => {
    const saved = await save.mutateAsync({ name: member.name, email: member.email, role: member.role, phone }).then(() => true, () => false)
    if (saved) setEditing(false)
  })

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Field label={t('Phone of {{name}}', { name: member.name })} htmlFor={field} error={error} hint={t('Leave it empty to remove the phone.')}>
        <Input id={field} type="tel" inputMode="tel" autoComplete="off" autoFocus aria-invalid={!!error} {...form.register('phone')} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{t('Save')}</Button>
        <Button variant="outlined" color="inherit" onClick={() => setEditing(false)}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}
