import type { Conversation } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { whenLabel } from '../../../lib/dates'

type ConversationsCardProps = {
  conversations: Conversation[]
  names: Map<string, string>
  unitsOf: Map<string, string[]>
}

export function ConversationsCard({ conversations, names, unitsOf }: ConversationsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      <List dividers>
        {conversations.map((c) => (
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
  )
}
