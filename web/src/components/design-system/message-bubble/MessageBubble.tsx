import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'

/**
 * How the balloon is drawn: on the page with a line around it, filled on a card, in the soft colour of the team, or
 * with the line of what is automatic.
 */
export type BubbleTone = 'paper' | 'muted' | 'soft' | 'accent'

const tones: Record<BubbleTone, object> = {
  paper: { bgcolor: 'background.paper', borderColor: 'divider' },
  muted: { bgcolor: 'background.default', borderColor: 'divider' },
  soft: { bgcolor: 'primary.soft', borderColor: 'primary.soft' },
  accent: { bgcolor: 'background.paper', borderColor: 'primary.main' },
}

export type MessageBubbleProps = {
  /** The side of the conversation the message sits on: who asks on the left, who answers on the right. */
  side: 'left' | 'right'
  tone: BubbleTone
  /** The initials or the icon of who wrote it, beside the balloon. */
  avatar: ReactNode
  /** Who wrote it, in words; the side is never the only sign. */
  author: ReactNode
  /** A word about the message beside the name, such as "Automatic". */
  tag?: ReactNode
  /** When it was written, in words. */
  when: string
  /** The exact time, shown on hover. */
  whenTitle?: string
  children: ReactNode
}

/**
 * One message of a conversation, as an item of a list: a balloon with who wrote it, when and what, on the side of who
 * wrote it. The text keeps a width that is good to read while the conversation takes the whole space.
 */
export function MessageBubble({ side, tone, avatar, author, tag, when, whenTitle, children }: MessageBubbleProps): ReactElement {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25, flexDirection: side === 'left' ? 'row' : 'row-reverse' }}>
      <Box sx={{ flex: 'none' }}>{avatar}</Box>
      <Box sx={[{ minWidth: 0, maxWidth: 'min(100%, 68ch)', border: 1, borderRadius: 1.5, px: 1.75, py: 1.25 }, tones[tone]]}>
        <Typography component="p" variant="body2" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.25, mb: 0.25 }}>
          <Box component="b" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{author}</Box>
          {tag}
          <Box component="span" title={whenTitle} sx={{ typography: 'caption', color: 'text.secondary' }}>{when}</Box>
        </Typography>
        {children}
      </Box>
    </Box>
  )
}
