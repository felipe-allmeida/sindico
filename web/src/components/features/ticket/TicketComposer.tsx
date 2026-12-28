import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { usePostMessage } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { messageSchema, type MessageForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Icon } from '../../design-system/icon/Icon'
import { Textarea } from '../../design-system/textarea/Textarea'

export type TicketComposerProps = {
  ticketId: string
  /** The team answering someone else's request; anyone else writes a new message. */
  answering: boolean
  resolved: boolean
  /** The first name of the person who opened it, when the team knows it, to say whom the answer goes to. */
  replyTo?: string
  /** How the answer is signed for who receives it: the name and the role of who writes. */
  sentAs?: string
  /** One line, with the button beside the box, for the bottom of a phone. */
  compact?: boolean
}

/**
 * The box to write in at the end of the conversation, with the send button inside it. Under the text it says that
 * the person is told and how the answer is signed, or that a message reopens a closed request. On a phone it is one
 * line, and only the warning about reopening stays.
 */
export function TicketComposer({ ticketId, answering, resolved, replyTo = '', sentAs = '', compact = false }: TicketComposerProps): ReactElement {
  const { t } = useTranslation()
  const post = usePostMessage(ticketId)
  const form = useForm<MessageForm>({ resolver: zodResolver(messageSchema), defaultValues: { body: '' } })
  const bodyError = form.formState.errors.body?.message
  const label = answering ? t('Answer') : t('New message')
  const placeholder = !answering ? t('Write to the manager') : replyTo ? t('Reply to {{name}}', { name: replyTo }) : label
  const hint = resolved
    ? t('Sending a message reopens the request.')
    : answering && sentAs
      ? replyTo ? t('{{name}} is told and reads it as {{author}}.', { name: replyTo, author: sentAs }) : t('The person is told and reads it as {{author}}.', { author: sentAs })
      : ''

  const send = form.handleSubmit(async ({ body }) => {
    const ok = await post.mutateAsync(body).then(() => true, () => false)
    if (ok) form.reset()
  })

  const field = (
    <Textarea id={`reply-${ticketId}`} rows={compact ? 1 : 2} aria-label={label} placeholder={placeholder} aria-invalid={!!bodyError}
      aria-describedby={bodyError ? `reply-${ticketId}-error` : undefined} {...form.register('body')}
      sx={{ '& .MuiOutlinedInput-notchedOutline': { border: 0 } }} />
  )
  const button = (
    <Button variant="contained" size="small" type="submit" fullWidth={false} disabled={post.isPending} endIcon={<Icon name="ArrowUp" size={16} />}>
      {t('Send')}
    </Button>
  )

  return (
    <Box component="form" onSubmit={send} noValidate sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: compact ? 0.5 : 1 }}>
      {compact && resolved && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{hint}</Typography>}
      <Box sx={{
        border: 1, borderColor: bodyError ? 'error.main' : 'divider', borderRadius: 1.5, bgcolor: 'background.paper',
        '&:focus-within': { borderColor: bodyError ? 'error.main' : 'primary.main' },
        ...(compact && { display: 'flex', alignItems: 'flex-end', gap: 0.5, pr: 0.75 }),
      }}>
        {compact ? <Box sx={{ flex: 1, minWidth: 0 }}>{field}</Box> : field}
        {compact ? <Box sx={{ flex: 'none', mb: 0.75 }}>{button}</Box> : (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 1, pb: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', pl: 0.5, minWidth: 0, overflowWrap: 'anywhere' }}>{hint}</Typography>
            <Box sx={{ flex: 'none' }}>{button}</Box>
          </Box>
        )}
      </Box>
      {bodyError && <Typography id={`reply-${ticketId}-error`} variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>{bodyError}</Typography>}
      {post.isError && <ErrorNote>{errorMessage(post.error)}</ErrorNote>}
    </Box>
  )
}
