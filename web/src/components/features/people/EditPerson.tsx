import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useChangeEmail, useChangeRole, useRemoveMember } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Member, Role } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Select } from '../../design-system/select/Select'
import { grantableResidentRoles, grantableRoles, roleLabel } from '../../../lib/labels'
import { personEmailSchema, type PersonEmailForm } from '../../../lib/schemas'

type EditPersonProps = {
  member: Member
  /** The role of who is correcting, which decides the roles they can give. */
  actorRole: string
  onClose: () => void
  /** Called with what to say once something was saved. */
  onDone: (notice: string) => void
}

/**
 * Corrects a person of the building: the role, the e-mail they sign in with, or takes them out. Only the manager acts
 * on the management team; the server says the same.
 */
export function EditPerson({ member, actorRole, onClose, onDone }: EditPersonProps): ReactElement {
  const { t } = useTranslation()
  const changeRole = useChangeRole()
  const changeEmail = useChangeEmail()
  const remove = useRemoveMember()
  const grantable = member.role === 'Staff' ? grantableRoles(actorRole) : grantableResidentRoles(actorRole)
  const canAct = grantableRoles(actorRole).includes(member.role)
  const [role, setRole] = useState<Role>(member.role)
  const form = useForm<PersonEmailForm>({ resolver: zodResolver(personEmailSchema), defaultValues: { email: member.email } })
  const emailError = form.formState.errors.email?.message
  const busy = changeRole.isPending || changeEmail.isPending || remove.isPending
  const failure = changeRole.error ?? changeEmail.error ?? remove.error
  const field = `email-${member.userId}`

  function clear() {
    changeRole.reset()
    changeEmail.reset()
    remove.reset()
  }

  async function saveRole() {
    clear()
    const saved = await changeRole.mutateAsync({ userId: member.userId, role }).then(() => true, () => false)
    if (saved) onDone(t('{{name}} is now {{role}}.', { name: member.name, role: roleLabel(role) }))
  }

  const saveEmail = form.handleSubmit(async ({ email }) => {
    clear()
    const saved = await changeEmail.mutateAsync({ userId: member.userId, email }).then(() => true, () => false)
    if (saved) onDone(t('{{name}} now signs in with {{email}}.', { name: member.name, email: email.toLowerCase() }))
  })

  async function leave() {
    clear()
    const removed = await remove.mutateAsync(member.userId).then(() => true, () => false)
    if (removed) onDone(t('{{name}} was taken out of the building.', { name: member.name }))
  }

  return (
    <Card title={t('Correct {{name}}', { name: member.name })}>
      {!canAct ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Only the manager changes the people of the management team.')}</Typography>
      ) : (
        <List dividers>
          <ListItem>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
              <Box sx={{ flex: '1 1 220px' }}>
                <Select id={`role-${member.userId}`} label={t('Role')} value={role} onChange={(chosen) => setRole(chosen as Role)}
                  options={grantable.map((r) => ({ value: r, label: roleLabel(r) }))} />
              </Box>
              <Button variant="contained" onClick={() => void saveRole()} disabled={busy || role === member.role}>{t('Save the role')}</Button>
            </Box>
          </ListItem>
          <ListItem>
            <Box component="form" onSubmit={saveEmail} noValidate sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
              <Box sx={{ flex: '1 1 260px' }}>
                <Field label={t('E-mail to sign in')} htmlFor={field} error={emailError} hint={t('The codes to sign in go to this address from now on, and the password the person had stops working.')}>
                  <Input id={field} type="email" autoComplete="off" aria-invalid={!!emailError} {...form.register('email')} />
                </Field>
              </Box>
              <Button variant="contained" type="submit" fullWidth={false} disabled={busy}>{t('Save the e-mail')}</Button>
            </Box>
          </ListItem>
          <ListItem>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', flex: '1 1 260px' }}>
                {t('Taking a person out ends their access and their links to units. Their requests stay.')}
              </Typography>
              <Confirm label={t('Take out of the building')} name={t('Take {{name}} out of the building', { name: member.name })}
                yes={t('Yes, take out')} pending={remove.isPending} onConfirm={() => void leave()} />
            </Box>
          </ListItem>
        </List>
      )}
      {failure && <Box sx={{ mt: 1.5 }}><ErrorNote>{errorMessage(failure)}</ErrorNote></Box>}
      <Box sx={{ mt: 2, display: 'flex' }}>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Close')}</Button>
      </Box>
    </Card>
  )
}
