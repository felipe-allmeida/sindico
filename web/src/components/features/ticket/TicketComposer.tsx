import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactElement } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { usePostMessage } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { initials } from '../../../lib/labels'
import { messageSchema, type MessageForm } from '../../../lib/schemas'
import { Avatar } from '../../design-system/avatar/Avatar'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Icon } from '../../design-system/icon/Icon'
import { Textarea } from '../../design-system/textarea/Textarea'

export type TicketComposerProps = {
  ticketId: string
  /** The team answering someone else's request; anyone else writes a new message. */
  answering: boolean
  resolved: boolean
  /** The reader's own name, for the initials beside the box. */
  myName: string
  /** The first name of the person who opened it, when the team knows it, to say whom the answer goes to. */
  replyTo?: string
}

/**
 * The box to write in at the end of the conversation, beside the reader's initials, with the send button inside it, at
 * its lower corner, so the button reads as part of the message and not as an action of the page.
 */
export function TicketComposer({ ticketId, answering, resolved, myName, replyTo = '' }: TicketComposerProps): ReactElement {
  const { t } = useTranslation()
  const post = usePostMessage(ticketId)
  const form = useForm<MessageForm>({ resolver: zodResolver(messageSchema), defaultValues: { body: '' } })
  const bodyError = form.formState.errors.body?.message
  const label = answering ? t('Answer') : t('New message')
  const placeholder = !answering ? t('Write to the manager') : replyTo ? t('Reply to {{name}}', { name: replyTo }) : label

  const send = form.handleSubmit(async ({ body }) => {
    const ok = await post.mutateAsync(body).then(() => true, () => false)
    if (ok) form.reset()
  })

  return (
    <Box component="form" onSubmit={send} noValidate sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
      <Avatar alt="">{initials(myName)}</Avatar>
      <Box sx={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{
          border: 1, borderColor: bodyError ? 'error.main' : 'divider', borderRadius: 1.5, bgcolor: 'background.paper',
          '&:focus-within': { borderColor: bodyError ? 'error.main' : 'primary.main' },
        }}>
          <Textarea id={`reply-${ticketId}`} rows={2} aria-label={label} placeholder={placeholder} aria-invalid={!!bodyError}
            aria-describedby={bodyError ? `reply-${ticketId}-error` : undefined} {...form.register('body')}
            sx={{ '& .MuiOutlinedInput-notchedOutline': { border: 0 } }} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 1, pb: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', pl: 0.5 }}>
              {resolved ? t('Sending a message reopens the request.') : ''}
            </Typography>
            <Button variant="contained" size="small" type="submit" fullWidth={false} disabled={post.isPending} endIcon={<Icon name="ArrowUp" size={16} />}>
              {t('Send')}
            </Button>
          </Box>
        </Box>
        {bodyError && <Typography id={`reply-${ticketId}-error`} variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>{bodyError}</Typography>}
        {post.isError && <ErrorNote>{errorMessage(post.error)}</ErrorNote>}
      </Box>
    </Box>
  )
}
