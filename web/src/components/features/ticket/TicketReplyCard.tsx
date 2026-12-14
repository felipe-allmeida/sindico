import type { UseFormReturn } from 'react-hook-form'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Textarea } from '../../design-system/textarea/Textarea'
import type { MessageForm } from '../../../lib/schemas'

type TicketReplyCardProps = {
  send: (event?: React.BaseSyntheticEvent) => Promise<void>
  answering: boolean
  bodyError: string | undefined
  resolved: boolean
  form: UseFormReturn<MessageForm>
  failed: boolean
  error: Error | null
  pending: boolean
}

export function TicketReplyCard({ send, answering, bodyError, resolved, form, failed, error, pending }: TicketReplyCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      <Box component="form" onSubmit={send} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Field label={answering ? t('Answer') : t('New message')} htmlFor="reply" error={bodyError}
          hint={resolved && !answering ? t('Sending a message reopens the request.') : undefined}>
          <Textarea id="reply" rows={3} aria-invalid={!!bodyError} {...form.register('body')} />
        </Field>
        {failed && <ErrorNote>{errorMessage(error)}</ErrorNote>}
        <Box><Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{t('Send')}</Button></Box>
      </Box>
    </Card>
  )
}
