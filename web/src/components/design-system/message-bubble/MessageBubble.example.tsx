import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { initials, roleLabel } from '../../../lib/labels'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Avatar } from '../avatar/Avatar'
import { Icon } from '../icon/Icon'
import { Tag } from '../tag/Tag'
import { MessageBubble } from './MessageBubble'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 40 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="MessageBubble" use={t('MessageBubble is one message of a conversation: who asks on the left, who answers on the right, each balloon with who wrote it, when and what. The colour and the side are never the only sign: the name and a word such as "Automatic" say who speaks.')}>
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <MessageBubble side="left" tone="paper" avatar={<Avatar alt="">{initials('Bruno Reis')}</Avatar>} author="Bruno Reis" when={t('yesterday')}>
          <Typography>{t('Water is dripping on parking space 12.')}</Typography>
        </MessageBubble>
        <MessageBubble side="right" tone="accent" avatar={<Avatar alt=""><Icon name="Sparkle" size={18} /></Avatar>} author={t('Assistant')} tag={<Tag>{t('Automatic')}</Tag>} when={t('yesterday')}>
          <Typography>{t('I opened request 1042 and told the team.')}</Typography>
        </MessageBubble>
        <MessageBubble side="right" tone="soft" avatar={<Avatar alt="">{initials('Paula Teixeira')}</Avatar>} author={`Paula Teixeira · ${roleLabel('Manager')}`} when={t('today')}>
          <Typography>{t('The plumber comes tomorrow morning.')}</Typography>
        </MessageBubble>
      </Box>
    </Piece>
  )
}
