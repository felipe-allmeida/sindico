import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { whenLabel } from '../../lib/dates'
import { usePeople } from '../../components/features/conversations/usePeople'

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
          <List dividers>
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
