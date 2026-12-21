import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useEffect, useEffectEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/design-system/icon/Icon'
import { whatsappPalette } from './whatsappPalette'

export const otherTypingDuration = 1000
export const userTypingDuration = 1500

const tightBubbleCorner = 'calc(0.75 * var(--mui-shape-borderRadius))'

const typingPulse = keyframes({
  '0%, 100%': { opacity: 0.45 },
  '50%': { opacity: 1 },
})

export type WhatsappMessageData = {
  message: string
  sender: 'User' | 'Other'
  time: string
  file?: string
  typingDuration?: number
}

type WhatsappMessageProps = WhatsappMessageData & {
  status: 'pending' | 'typing' | 'sent'
  onDraftChange?: (draft: string) => void
  onComplete?: () => void
}

/** One simulated message and its typing animation. */
export function WhatsappMessage({
  message, sender, time, file, typingDuration, status, onDraftChange, onComplete,
}: WhatsappMessageProps): ReactNode {
  const { t } = useTranslation()
  const isUser = sender === 'User'
  const sent = status === 'sent'
  const duration = typingDuration ?? (isUser ? userTypingDuration : otherTypingDuration)
  const updateDraft = useEffectEvent((draft: string) => onDraftChange?.(draft))
  const finish = useEffectEvent(() => onComplete?.())

  useEffect(() => {
    if (status !== 'typing') return

    const timers = [window.setTimeout(() => finish(), duration)]
    if (isUser) {
      const characters = Array.from(message)
      updateDraft(characters[0] ?? '')
      // Hold the completed draft for the last quarter of the animation.
      const revealDuration = duration * 0.75
      for (let index = 1; index < characters.length; index += 1) {
        const delay = Math.round(revealDuration * index / (characters.length - 1))
        timers.push(window.setTimeout(() => updateDraft(characters.slice(0, index + 1).join('')), delay))
      }
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [status, isUser, duration, message])

  // The final bubble reserves space at the current width, even before it is sent.
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', justifyItems: isUser ? 'end' : 'start' }}>
      <Box key={sent ? 'sent' : 'pending'} aria-hidden={sent ? undefined : true} sx={{
        gridArea: '1 / 1', visibility: sent ? 'visible' : 'hidden',
        maxWidth: 'min(100%, 325px)', px: 1.5, py: 1,
        border: 1, borderColor: whatsappPalette.border, borderRadius: 1.5,
        borderTopLeftRadius: isUser ? undefined : tightBubbleCorner,
        borderTopRightRadius: isUser ? tightBubbleCorner : undefined,
        bgcolor: isUser ? whatsappPalette.outgoing : whatsappPalette.incoming,
        color: whatsappPalette.text, overflowWrap: 'anywhere',
      }}>
        {!isUser && <Typography variant="caption" component="p" sx={{ fontWeight: 700, color: whatsappPalette.header }}>{t('Virtual assistant')}</Typography>}
        <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{bold(message)}</Typography>
        {file && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, p: 1, borderRadius: 1, bgcolor: whatsappPalette.paper }}>
            <Box sx={{ color: whatsappPalette.header, display: 'flex', flexShrink: 0 }}><Icon name="Folder" size={20} /></Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{file}</Typography>
          </Box>
        )}
        <Typography variant="caption" component="p" sx={{ textAlign: 'right', color: whatsappPalette.muted }}>{time}</Typography>
      </Box>
      {status === 'typing' && !isUser && (
        <Box role="img" aria-label={t('Virtual assistant is typing')} sx={{
          gridArea: '1 / 1', alignSelf: 'start', display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 32, px: 1.5,
          border: 1, borderRadius: 1.5, borderTopLeftRadius: tightBubbleCorner, borderColor: whatsappPalette.border,
          bgcolor: whatsappPalette.incoming,
          '& > span': { width: 6, height: 6, borderRadius: 999, bgcolor: whatsappPalette.muted },
          '@media (prefers-reduced-motion: no-preference)': {
            '& > span': { animation: `${typingPulse} 720ms ease-in-out infinite` },
            '& > span:nth-of-type(2)': { animationDelay: '120ms' },
            '& > span:nth-of-type(3)': { animationDelay: '240ms' },
          },
        }}>
          <span />
          <span />
          <span />
        </Box>
      )}
    </Box>
  )
}

/** The text with the parts between asterisks in bold, as WhatsApp shows them. */
function bold(text: string): ReactNode[] {
  return text.split('*').map((part, index) => (index % 2 === 1 ? <b key={index}>{part}</b> : part))
}
