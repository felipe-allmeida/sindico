import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import { keyframes, ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { theme } from '../../theme/theme'
import { chats, type Chat, type ChatMessage } from '../content'
import { LandingSection } from './LandingSection'

// Animation timings in milliseconds.
export const ticketStartDelay = 1000
export const ticketTypingDuration = 1000
export const documentsStartDelay = 1000
export const documentsUserTypingDuration = 1000
export const documentsAssistantTypingDuration = 1000

const visibilityThreshold = 0.25
const typingPulse = keyframes({
  '0%, 100%': { backgroundColor: 'var(--mui-palette-text-secondary)', opacity: 0.55 },
  '50%': { backgroundColor: 'var(--mui-palette-primary-main)', opacity: 1 },
})

type ChatPhase = 'waiting' | 'typing' | 'answered'

const chatPhases = {
  waiting: { request: 'waiting', document: 'waiting', next: null },
  ticketStart: { request: 'waiting', document: 'waiting', next: { phase: 'request', delay: ticketStartDelay } },
  request: { request: 'typing', document: 'waiting', next: { phase: 'documentsStart', delay: ticketTypingDuration } },
  documentsStart: { request: 'answered', document: 'waiting', next: { phase: 'documentDraft', delay: documentsStartDelay } },
  documentDraft: { request: 'answered', document: 'waiting', next: { phase: 'document', delay: documentsUserTypingDuration } },
  document: { request: 'answered', document: 'typing', next: { phase: 'answered', delay: documentsAssistantTypingDuration } },
  answered: { request: 'answered', document: 'answered', next: null },
} as const

/** The WhatsApp examples appear side by side on wide screens, with only the document example on phones. */
export function WhatsAppSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="whatsapp" title={t('What the conversation on WhatsApp looks like')}>
      <Stack spacing={2.5}>
        <Typography variant="title" component="p" sx={{ fontWeight: 400, maxWidth: '48rem' }}>
          {t('The resident writes as to a person, and the assistant answers at any hour. Examples with made-up data.')}
        </Typography>
        <Box id="landing-whatsapp-examples">
          <WhatsAppExamples />
        </Box>
      </Stack>
    </LandingSection>
  )
}

/** The chat demonstrations that play once the examples come into view. */
export function WhatsAppExamples(): ReactElement {
  const examplesGrid = useRef<HTMLDivElement>(null)
  const [sequence, setSequence] = useState<keyof typeof chatPhases>('waiting')
  const [draftPreview, setDraftPreview] = useState('')
  const { request: requestPhase, document: documentPhase, next } = chatPhases[sequence]
  const examples = chats()
  const draftText = examples.find((chat) => chat.draft !== undefined)?.draft?.text ?? ''

  useEffect(() => {
    const element = examplesGrid.current
    if (!element) return

    function startSequence(): void {
      const mobileQuery = theme.breakpoints.down('md').replace('@media ', '')
      setSequence(window.matchMedia?.(mobileQuery).matches ? 'documentsStart' : 'ticketStart')
    }

    if (typeof IntersectionObserver === 'undefined') {
      startSequence()
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry || entry.intersectionRatio < visibilityThreshold) return
      observer.disconnect()
      startSequence()
    }, { threshold: visibilityThreshold })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!next) return
    const timer = window.setTimeout(() => setSequence(next.phase), next.delay)
    return () => window.clearTimeout(timer)
  }, [next])

  useEffect(() => {
    if (sequence !== 'documentDraft') return

    const characters = Array.from(draftText)
    // The completed draft stays visible for the final quarter of this stage.
    const revealDuration = documentsUserTypingDuration * 0.75
    const remainingCharacters = characters.slice(1)
    setDraftPreview(characters[0] ?? '')

    const timers = remainingCharacters.map((_, index) => {
      const delay = Math.round(revealDuration * (index + 1) / remainingCharacters.length)
      const preview = characters.slice(0, index + 2).join('')
      return window.setTimeout(() => setDraftPreview(preview), delay)
    })
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [sequence, draftText])

  return (
    <ThemeProvider theme={theme} colorSchemeNode={null} storageManager={null} disableStyleSheetGeneration>
      <Box ref={examplesGrid} data-theme="light" sx={{ display: 'grid', gap: 6, gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' } }}>
        {examples.map((chat) => (
          <ChatWindow key={chat.title} chat={chat}
            phase={chat.draft ? documentPhase : requestPhase}
            draftPreview={chat.draft ? draftPreview : undefined} />
        ))}
      </Box>
    </ThemeProvider>
  )
}

/** One conversation drawn as a WhatsApp window: its subject on top and the messages below. */
function ChatWindow({ chat, phase, draftPreview }: {
  chat: Chat
  phase: ChatPhase
  draftPreview?: string
}): ReactElement {
  const { t } = useTranslation()
  const messageLog = useRef<HTMLDivElement>(null)
  const { draft } = chat

  useEffect(() => {
    if (phase === 'waiting') return
    const log = messageLog.current
    if (log) log.scrollTop = log.scrollHeight
  }, [phase])

  return (
    <Paper component="figure" variant="outlined" sx={{
      display: draft ? 'flex' : { xs: 'none', md: 'flex' }, flexDirection: 'column', borderRadius: 2, overflow: 'hidden',
    }}>
      <Stack component="figcaption" direction="row" spacing={1} sx={{
        alignItems: 'center', bgcolor: 'background.raised', borderBottom: 1, borderColor: 'divider', px: 2, py: 1.5,
      }}>
        <Icon name="WhatsApp" size={20} />
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{chat.title}</Typography>
      </Stack>
      <Stack ref={messageLog} role="log" aria-label={chat.title} spacing={1} sx={{
        flex: 'none', height: 420, overflowY: 'auto', p: 2, bgcolor: 'background.paper',
        '& > *': { flexShrink: 0 },
      }}>
        {chat.initialMessages.map((message) => <Bubble key={message.from} message={message} />)}
        {draft && phase !== 'waiting' && <Bubble message={draft} />}
        {phase === 'typing' && (
          <Box role="img" aria-label={t('Virtual assistant is typing')} sx={{
            display: 'flex', alignSelf: 'flex-start', alignItems: 'center', gap: 0.5, minHeight: 30, px: 1.5,
            border: 1, borderRadius: 1.5, borderColor: 'divider', bgcolor: 'background.default',
            '& > span': { width: 6, height: 6, borderRadius: 999, bgcolor: 'text.secondary' },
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
        {phase === 'answered' && <Bubble message={chat.reply} />}
      </Stack>
      <Stack direction="row" spacing={1} aria-hidden={draft ? undefined : true}
        sx={{ alignItems: 'center', p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Box sx={{
          flex: 1, minWidth: 0, minHeight: 40, px: 1.75, py: 1, typography: 'body1', cursor: 'default',
          border: 1, borderRadius: 1, borderColor: 'divider', bgcolor: 'background.paper',
          overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        }}>
          {phase === 'waiting' && draftPreview}
        </Box>
        <Box aria-hidden="true" sx={{
          display: 'grid', placeItems: 'center', flex: 'none', minWidth: 64, minHeight: 32, px: 1.5,
          typography: 'caption', fontWeight: 600, borderRadius: 999, userSelect: 'none',
          bgcolor: 'primary.main', color: 'primary.contrastText', cursor: 'default',
        }}>
          {t('Send')}
        </Box>
      </Stack>
    </Paper>
  )
}

/** One message: the resident on the right, the assistant on the left with its label, as WhatsApp shows them. */
function Bubble({ message }: { message: ChatMessage }): ReactElement {
  const { t } = useTranslation()
  const resident = message.from === 'resident'
  return (
    <Box sx={{
      alignSelf: resident ? 'flex-end' : 'flex-start', maxWidth: '325px', px: 1.5, py: 1, borderRadius: 1.5,
      bgcolor: resident ? 'primary.soft' : 'background.default', border: resident ? 0 : 1, borderColor: 'divider',
    }}>
      {!resident && <Typography variant="caption" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>{t('Virtual assistant')}</Typography>}
      <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{bold(message.text)}</Typography>
      {message.file && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, p: 1, borderRadius: 1, bgcolor: 'background.paper' }}>
          <Box sx={{ color: 'primary.main', display: 'flex' }}><Icon name="Folder" size={20} /></Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{message.file}</Typography>
        </Box>
      )}
      <Typography variant="caption" component="p" sx={{ textAlign: 'right', color: 'text.secondary' }}>{message.time}</Typography>
    </Box>
  )
}

/** The text with the parts between asterisks in bold, as WhatsApp shows them. */
function bold(text: string): ReactNode[] {
  return text.split('*').map((part, index) => (index % 2 === 1 ? <b key={index}>{part}</b> : part))
}
