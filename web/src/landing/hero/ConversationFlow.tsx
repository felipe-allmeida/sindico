import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { heroMessages, type HeroMessage } from '../content'
import { WhatsAppMark } from '../product/drawings'
import { flowLayout } from './flowState'

const { boxTop, headHeight, rowHeight, rows, looseHeight } = flowLayout
/** Twice the messages, because more than one round of them is on the page at once. */
const rounds = [0, 1]

/**
 * Loose messages of the residents that become a tidy list of conversations, each with its unit and how it stands.
 * @remarks The list is drawn full, so the page makes sense before its script arrives; startConversationFlow then hides
 * the drawn rows and moves the messages.
 */
export function ConversationFlow(): ReactElement {
  const { t } = useTranslation()
  const messages = heroMessages()
  return (
    <Box component="figure" role="img" data-landing-flow
      aria-label={t('Loose messages of the residents become a list of conversations, each with the unit and how it stands')}
      sx={{
        position: 'relative', height: boxTop + headHeight + rows * rowHeight + 1, minWidth: 0,
        '& [data-flow-message]': { visibility: 'hidden' },
        '&[data-flow-ready]': {
          '& [data-flow-message]': { visibility: 'visible' },
          '& [data-flow-row]': { display: 'none' },
        },
      }}>
      <Box sx={{ position: 'absolute', inset: `${boxTop}px 0 0`, bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, height: headHeight - 1, borderBottom: 1, borderColor: 'divider' }}>
          <WhatsAppMark />
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{t('Conversations of the Jacaranda Building')}</Typography>
        </Box>
        {messages.slice(0, rows).map((message) => (
          <Box key={message.unit} data-flow-row sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: rowHeight, px: 1.75, borderTop: 1, borderColor: 'divider', '&:first-of-type': { borderTop: 0 } }}>
            <UnitMark unit={message.unit} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" component="p" sx={{ fontWeight: 600 }}>{t('Apt {{unit}}', { unit: message.unit })}</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{message.text}</Typography>
            </Box>
            <StatusTag tone={message.tone}>{message.status}</StatusTag>
          </Box>
        ))}
      </Box>
      {rounds.flatMap((round) => messages.map((message) => <Message key={`${round}-${message.unit}`} message={message} />))}
    </Box>
  )
}

function UnitMark({ unit }: { unit: string }): ReactElement {
  return (
    <Box component="span" sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, flex: 'none', borderRadius: 999, bgcolor: 'background.raised', color: 'text.primary', typography: 'caption', fontWeight: 600 }}>{unit}</Box>
  )
}

/** One message, with everything it shows as a bubble and as a row; the script decides what shows and where. */
function Message({ message }: { message: HeroMessage }): ReactElement {
  const { t } = useTranslation()
  const part = { position: 'absolute', left: 0, top: 0, whiteSpace: 'nowrap' } as const
  return (
    <Box data-flow-message sx={{
      position: 'absolute', left: 0, top: 0, height: looseHeight, opacity: 0, willChange: 'transform',
      '&[data-joined]::after': { content: '""', position: 'absolute', left: 62, right: 16, bottom: 0, borderBottom: 1, borderColor: 'divider' },
    }}>
      <Box data-part="back" sx={{
        ...part, inset: 0, border: 1, borderRadius: 1.5,
        borderColor: 'color-mix(in srgb, var(--mui-palette-primary-main) calc(8% + var(--loose, 100%) * 0.4), transparent)',
        bgcolor: 'color-mix(in srgb, var(--mui-palette-primary-soft) var(--loose, 100%), var(--mui-palette-background-paper))',
      }} />
      <Box data-part="unit" sx={{ ...part, left: 14, top: 14 }}><UnitMark unit={message.unit} /></Box>
      <Typography data-part="name" variant="caption" component="span" sx={{ ...part, left: 62, top: 12, fontWeight: 600 }}>{t('Apt {{unit}}', { unit: message.unit })}</Typography>
      <Typography data-part="text" variant="body2" component="span" color="text.secondary" sx={{ ...part, overflow: 'hidden', textOverflow: 'ellipsis' }}>{message.text}</Typography>
      <Box data-part="status" sx={{ ...part, left: 'auto', right: 14, top: 9 }}><StatusTag tone={message.tone}>{message.status}</StatusTag></Box>
      {message.settled && <Box data-part="settled" sx={{ ...part, left: 'auto', right: 14, top: 9 }}><StatusTag tone="good">{message.settled}</StatusTag></Box>}
    </Box>
  )
}
