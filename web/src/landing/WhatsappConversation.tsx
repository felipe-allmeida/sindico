import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Avatar } from '../components/design-system/avatar/Avatar'
import { Icon } from '../components/design-system/icon/Icon'
import { WhatsappMessage, type WhatsappMessageData } from './WhatsappMessage'
import { whatsappPalette } from './whatsappPalette'

const loopDelay = 1000
const frameRadius = 'calc(4 * var(--mui-shape-borderRadius))'
const screenRadius = 'calc(3 * var(--mui-shape-borderRadius))'
const narrowComposer = '@media (width < 360px)'

type WhatsappConversationProps = {
  title: string
  messages: readonly WhatsappMessageData[]
  initialMessages?: readonly WhatsappMessageData[]
  playing?: boolean
  startDelay?: number
  hideOnMobile?: boolean
  loop?: boolean
  onComplete?: () => void
}

/** A simulated conversation that sends each message after the previous one finishes. */
export function WhatsappConversation({
  title, messages, initialMessages = [], playing = true, startDelay = 0, hideOnMobile = false,
  loop = false, onComplete,
}: WhatsappConversationProps): ReactElement {
  const { t } = useTranslation()
  const [started, setStarted] = useState(startDelay === 0)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [draft, setDraft] = useState('')
  const active = playing && started
  const finished = messages.length > 0 && currentIndex === messages.length

  useEffect(() => {
    if (!playing || started) return
    const timer = window.setTimeout(() => setStarted(true), startDelay)
    return () => window.clearTimeout(timer)
  }, [playing, started, startDelay])

  useEffect(() => {
    if (!active || !loop || !finished) return
    const timer = window.setTimeout(() => setCurrentIndex(0), loopDelay)
    return () => window.clearTimeout(timer)
  }, [active, loop, finished])

  function finishMessage(): void {
    const nextIndex = currentIndex + 1
    setDraft('')
    setCurrentIndex(nextIndex)
    if (nextIndex === messages.length) onComplete?.()
  }

  return (
    <Paper component="figure" aria-label={title} variant="outlined" sx={{
      display: hideOnMobile ? { xs: 'none', md: 'flex' } : 'flex',
      position: 'relative', flexDirection: 'column', width: '100%', maxWidth: '22.5rem', minWidth: 0, mx: 'auto',
      px: 1, pt: 3.5, pb: 1.25, border: 2, borderColor: whatsappPalette.frameEdge, borderRadius: frameRadius,
      bgcolor: whatsappPalette.frame,
      '&::before': {
        content: '""', position: 'absolute', top: 11, left: '50%', transform: 'translateX(-50%)',
        width: 40, height: 5, bgcolor: whatsappPalette.earpiece, borderRadius: 999,
      },
      '&::after': {
        content: '""', position: 'absolute', top: 10, left: 'calc(50% - 40px)',
        width: 7, height: 7, bgcolor: whatsappPalette.earpiece, borderRadius: 999,
      },
    }}>
      <Box sx={{
        display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, borderRadius: screenRadius, overflow: 'clip',
        bgcolor: whatsappPalette.paper, color: whatsappPalette.text,
        '&::after': {
          content: '""', alignSelf: 'center', width: 72, height: 4, mb: 0.75,
          bgcolor: whatsappPalette.text, borderRadius: 999,
        },
      }}>
        <Stack component="header" direction="row" spacing={1} sx={{
          alignItems: 'center', bgcolor: whatsappPalette.header, color: whatsappPalette.onHeader, px: 2, py: 1.5,
        }}>
          <Avatar src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} alt="" />
          <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{t('Condominium assistant')}</Typography>
            <Typography variant="caption" component="p">{title}</Typography>
          </Box>
        </Stack>
        <Stack role="log" aria-label={title} spacing={1} sx={{
          flex: '1 0 auto', minHeight: 340, px: 2, pt: 2, pb: 5,
        }}>
          {initialMessages.map((message, index) => <WhatsappMessage key={`initial-${index}`} {...message} status="sent" />)}
          {messages.map((message, index) => {
            const isTyping = active && index === currentIndex
            return (
              <WhatsappMessage key={index} {...message}
                status={index < currentIndex ? 'sent' : isTyping ? 'typing' : 'pending'}
                onDraftChange={setDraft} onComplete={finishMessage} />
            )
          })}
        </Stack>
        <Stack direction="row" spacing={0.5} aria-hidden={!messages.some(({ sender }) => sender === 'User') || undefined}
          sx={{ alignItems: 'center', px: 1, pb: 2, [narrowComposer]: { px: 0.5 } }}>
          <Box sx={{
            display: 'flex', alignItems: 'center', gap: 0.5, flex: 1, minWidth: 0, minHeight: 40, px: 1, py: 1,
            typography: 'caption', cursor: 'default',
            border: 1, borderRadius: 999, borderColor: whatsappPalette.border, bgcolor: whatsappPalette.incoming,
            '& > svg': { flexShrink: 0, color: whatsappPalette.muted },
            [narrowComposer]: { gap: 0.25, px: 0.5 },
          }}>
            <Icon name="Emoji" size={16} />
            <Box component="span" sx={{ flex: 1, minWidth: 0, minHeight: '1lh', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {active && draft}
            </Box>
            <Icon name="Attachment" size={16} />
            <Icon name="Camera" size={16} />
          </Box>
          <Box aria-hidden="true" sx={{
            display: 'grid', placeItems: 'center', flex: 'none', width: 40, height: 40, borderRadius: 999,
            bgcolor: whatsappPalette.action, color: whatsappPalette.onHeader, cursor: 'default',
            [narrowComposer]: { width: 32, height: 32 },
          }}>
            <Icon name="Send" size={20} />
          </Box>
        </Stack>
      </Box>
    </Paper>
  )
}
