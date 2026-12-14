import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversation, useConversations, useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileLink } from '../../components/features/files/FileLink'
import { Photo } from '../../components/features/files/Photo'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Loading } from '../../components/base/Loading'
import { PageHeader } from '../../components/composed/PageHeader'
import { List, ListItem } from '../../components/base/List'
import { EmptyState } from '../../components/composed/EmptyState'
import { DetailHeader } from '../../components/composed/DetailHeader'
import { whenLabel } from '../../lib/dates'
import { unitLabel } from '../../lib/labels'

/** Names and units of the people, for whoever may read them. */
function usePeople() {
  const me = useCurrentUser()
  const members = useMembers(me.can(Permission.MembersRead))
  const units = useUnits(me.can(Permission.UnitsRead))
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])
  return { names, unitsOf }
}

export function ConversationsPage() {
  const { t } = useTranslation()
  const conversations = useConversations()
  const { names, unitsOf } = usePeople()

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
      <PageHeader title={t('Conversations')} description={t('What people asked the WhatsApp assistant and what it answered.')} />

      {conversations.isPending && <Loading />}
      {conversations.isError && <ErrorNote>{errorMessage(conversations.error)}</ErrorNote>}
      {conversations.data?.length === 0 && <EmptyState>{t('Nobody talked to the assistant yet.')}</EmptyState>}
      {conversations.data && conversations.data.length > 0 && (
        <Card>
          <List>
            {conversations.data.map((c) => (
              <ListItem key={c.userId}>
                <MuiLink component={RouterLink} to={`/conversations/${c.userId}`} underline="none"
                  sx={{ mx: -1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, borderRadius: 1, px: 1, py: 0.5, '&:hover': { bgcolor: 'primary.soft' } }}>
                  <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
                    <Typography component="b" noWrap sx={{ display: 'block', fontWeight: 600 }}>{names.get(c.userId) ?? t('Person of the building')}</Typography>
                    <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{(unitsOf.get(c.userId) ?? []).join(', ')}</Typography>
                  </Box>
                  <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{t('{{count}} messages sent', { count: c.asked })}</Typography>
                  <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{whenLabel(c.lastAt)}</Typography>
                </MuiLink>
              </ListItem>
            ))}
          </List>
        </Card>
      )}
    </Stack>
  )
}

export function ConversationPage() {
  const { t } = useTranslation()
  const { userId = '' } = useParams()
  const messages = useConversation(userId)
  const { names } = usePeople()
  const name = names.get(userId) ?? t('Person of the building')

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 760 }}>
      <DetailHeader back="/conversations" backLabel={t('Back to conversations')} title={name} />

      {messages.isPending && <Loading />}
      {messages.isError && <ErrorNote>{errorMessage(messages.error)}</ErrorNote>}
      {messages.data?.length === 0 && <EmptyState>{t('No messages yet.')}</EmptyState>}
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {messages.data?.map((m) => (
          <Box component="li" key={m.id}
            sx={[
              { maxWidth: '85%', borderRadius: 2, border: 1, px: 2, py: 1.5 },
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
          </Box>
        ))}
      </Box>
    </Stack>
  )
}
