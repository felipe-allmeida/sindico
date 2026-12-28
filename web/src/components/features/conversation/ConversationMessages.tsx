import type { ChatMessage } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FileLink } from '../files/FileLink'
import { Photo } from '../files/Photo'
import { whenLabel } from '../../../lib/dates'
import { resultsByMessage, type AskResult } from './results'

type ConversationMessagesProps = {
  messages: ChatMessage[] | undefined
  name: string
  userId: string
}

/**
 * How an ask ended, under the end of it: answered, not answered with the way to register the answer, or the request it
 * became. A request opened before the conversation recorded which one it was is only named.
 */
function Result({ result }: { result: AskResult }): ReactElement {
  const { t } = useTranslation()
  const link = { textUnderlineOffset: 4, fontWeight: 600 } as const

  return (
    <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5 }}>
      {result.outcome === 'Answered' && <StatusTag tone="good">{t('It answered')}</StatusTag>}
      {result.outcome === 'NoAnswer' && (
        <>
          <StatusTag tone="bad">{t('It could not answer')}</StatusTag>
          <MuiLink component={RouterLink} to="/info" variant="body2" sx={link}>{t('Register an answer')}</MuiLink>
        </>
      )}
      {result.outcome === 'RequestOpened' && (result.request
        ? <MuiLink component={RouterLink} to={`/tickets/${result.request.id}`} variant="body2" sx={link}>{t('See request {{number}}', { number: result.request.number })}</MuiLink>
        : <StatusTag tone="off">{t('Became a request')}</StatusTag>)}
    </Box>
  )
}

/**
 * The messages of a conversation with the assistant, oldest first, each ask closing with how it ended.
 */
export function ConversationMessages({ messages, name, userId }: ConversationMessagesProps): ReactElement {
  const { t } = useTranslation()
  const results = resultsByMessage(messages ?? [])

  return (
    <Box component="ol" aria-label={t('Messages')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {messages?.map((m) => (
        <Box component="li" key={m.id}
          sx={[
            { maxWidth: 'min(85%, 72ch)', borderRadius: 2, border: 1, px: 2, py: 1.5 },
            m.fromPerson
              ? { alignSelf: 'flex-start', borderColor: 'divider', bgcolor: 'background.paper' }
              : { alignSelf: 'flex-end', borderColor: 'primary.main', bgcolor: 'primary.soft' },
          ]}>
          <Typography component="p" variant="caption" sx={{ mb: 0.5, color: 'text.secondary' }}>{m.fromPerson ? name : t('Assistant')} · {whenLabel(m.at)}</Typography>
          {m.text && <Typography sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{m.text}</Typography>}
          {m.fileName && (m.isImage
            ? <Box sx={{ mt: 1 }}><Photo path={`/conversations/${userId}/messages/${m.id}/file`} label={m.text || m.fileName} /></Box>
            : <Typography sx={{ mt: 0.5 }}><FileLink path={`/conversations/${userId}/messages/${m.id}/file`}>{m.fileName}</FileLink></Typography>)}
          {!m.fileName && m.files > 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('{{count}} files', { count: m.files })}</Typography>}
          {!m.text && m.files === 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Message without text, such as an audio.')}</Typography>}
          {results.has(m.id) && <Result result={results.get(m.id)!} />}
        </Box>
      ))}
    </Box>
  )
}
