import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { useDecideProcurement } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Procurement, Quote } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Textarea } from '../../design-system/textarea/Textarea'
import { needsJustification } from '../../../lib/labels'

type DecisionProps = {
  procurement: Procurement
  quote: Quote
  onClose: () => void
}

export function Decision({ procurement, quote, onClose }: DecisionProps): ReactElement {
  const { t } = useTranslation()
  const decide = useDecideProcurement(procurement.id)
  const [justification, setJustification] = useState('')
  const [missing, setMissing] = useState(false)
  const required = needsJustification(procurement, quote.id)
  const fieldId = `justification-${quote.id}`

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (required && !justification.trim()) return setMissing(true)
    decide.mutate({ quoteId: quote.id, justification: justification.trim() })
  }

  return (
    <Box component="form" onSubmit={submit} noValidate
      sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 1.5 }}>
      <Field htmlFor={fieldId} error={missing ? t('Explain the choice.') : undefined}
        label={required ? t('Why this quote (required)') : t('Why this quote (optional)')}
        hint={required
          ? t('There are fewer than three quotes or this is not the lowest price, so the reason is shown to everyone.')
          : t('The decision cannot be changed afterwards.')}>
        <Textarea id={fieldId} rows={2} maxLength={1000} aria-invalid={missing} value={justification}
          onChange={(e) => { setJustification(e.target.value); setMissing(false) }} />
      </Field>
      {decide.isError && <ErrorNote>{errorMessage(decide.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={decide.isPending}>{t('Confirm {{supplier}}', { supplier: quote.supplier })}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}
