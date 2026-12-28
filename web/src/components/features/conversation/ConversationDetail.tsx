import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useConversation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { DetailHeader } from '../../design-system/detail-header/DetailHeader'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Page } from '../../design-system/page/Page'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { ConversationMessages } from './ConversationMessages'

export type ConversationDetailProps = {
  userId: string
  /** The name of the person, when the reader may see it. */
  name: string
  /** The units of the person, in words; empty when there is none. */
  place: string
  /** The address of the list, with its filter and its search. */
  back: string
  /** Alone on the screen, as on a phone, with the way back to the list; otherwise a box beside the list. */
  standalone?: boolean
}

/**
 * What one person and the assistant wrote to each other, to read only: nobody answers from here, and the screen says so.
 */
export function ConversationDetail({ userId, name, place, back, standalone = false }: ConversationDetailProps): ReactElement {
  const { t } = useTranslation()
  const messages = useConversation(userId)

  const frame = (children: ReactNode) => standalone
    ? <Page>{children}</Page>
    : (
      <Box component="article" aria-label={name} sx={{
        minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, p: 2.5, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper',
      }}>
        {children}
      </Box>
    )

  return frame(
    <>
      {standalone
        ? <DetailHeader back={back} backLabel={t('Back to conversations')} title={name}>{place && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{place}</Typography>}</DetailHeader>
        : (
          <Stack component="header" spacing={0.5}>
            {place && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{place}</Typography>}
            <Typography variant="heading" component="h2" sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
          </Stack>
        )}

      <Box component="section" aria-label={t('Conversation with the assistant')} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="h6" component={standalone ? 'h2' : 'h3'}>{t('Conversation with the assistant')}</Typography>
        {messages.isPending && <Skeleton rows={4} label={t('Loading the conversation…')} />}
        {messages.isError && (
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <ErrorNote>{errorMessage(messages.error)}</ErrorNote>
            <Button variant="outlined" color="inherit" size="small" onClick={() => void messages.refetch()}>{t('Try again')}</Button>
          </Stack>
        )}
        {messages.data?.length === 0 && <EmptyState>{t('No messages yet.')}</EmptyState>}
        {messages.data && messages.data.length > 0 && <ConversationMessages messages={messages.data} name={name} userId={userId} />}
        <Typography variant="body2" sx={{ px: 2, py: 1.25, borderRadius: 1.5, bgcolor: 'background.default', color: 'text.secondary' }}>
          {t('Read only: here the assistant is the one who answers, over WhatsApp.')}
        </Typography>
      </Box>
    </>,
  )
}
