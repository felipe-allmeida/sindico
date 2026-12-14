import Box from '@mui/material/Box'
import { useId, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'

type ReasonAskProps = {
  /** What the button that asks says, such as Refuse. */
  label: string
  /** What a screen reader says for that button, naming the booking. */
  name: string
  /** What the button that does it says, such as Refuse booking. */
  yes: string
  pending: boolean
  onConfirm: (reason: string) => void
}

/**
 * Refusing or cancelling a booking is not taken back, so it asks once more in the place of its own button, with the
 * reason the person is told. No window opens.
 */
export function ReasonAsk({ label, name, yes, pending, onConfirm }: ReasonAskProps): ReactElement {
  const { t } = useTranslation()
  const id = useId()
  const [asking, setAsking] = useState(false)
  const [reason, setReason] = useState('')

  if (!asking) {
    return <Button variant="outlined" color="inherit" disabled={pending} aria-label={name} onClick={() => setAsking(true)}>{label}</Button>
  }

  return (
    <Box role="group" aria-label={name} onKeyDown={(event) => { if (event.key === 'Escape') setAsking(false) }}
      sx={{ flex: '1 1 100%', display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1.5, bgcolor: 'background.raised', p: 1.5 }}>
      <Field label={t('Reason (the resident is told)')} htmlFor={id} hint={t('Optional.')}>
        <Input id={id} autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="outlined" color="error" disabled={pending} onClick={() => { setAsking(false); onConfirm(reason) }}>{yes}</Button>
        <Button variant="outlined" color="inherit" onClick={() => setAsking(false)}>{t('Go back')}</Button>
      </Box>
    </Box>
  )
}
