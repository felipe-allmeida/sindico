import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { theme } from '../../theme/theme'
import { WhatsappConversation } from '../WhatsappConversation'
import { otherTypingDuration, userTypingDuration, type WhatsappMessageData } from '../WhatsappMessage'
import { chats, type ChatMessage } from '../content'
import { LandingSection } from './LandingSection'

// Animation timings in milliseconds.
export const ticketStartDelay = 1000
export const ticketTypingDuration = otherTypingDuration
export const documentsStartDelay = 1000
export const documentsUserTypingDuration = userTypingDuration
export const documentsAssistantTypingDuration = otherTypingDuration

const visibilityThreshold = 0.25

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
  const [playRequest, setPlayRequest] = useState(false)
  const [playDocuments, setPlayDocuments] = useState(false)

  useEffect(() => {
    const element = examplesGrid.current
    if (!element) return

    function startSequence(): void {
      const mobileQuery = theme.breakpoints.down('md').replace('@media ', '')
      if (window.matchMedia?.(mobileQuery).matches) {
        setPlayDocuments(true)
      } else {
        setPlayRequest(true)
      }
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

  return (
    <ThemeProvider theme={theme} colorSchemeNode={null} storageManager={null} disableStyleSheetGeneration>
      <Box ref={examplesGrid} data-theme="light" sx={{
        display: 'grid', width: '100%', maxWidth: '48rem', mx: 'auto', gap: 6,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
      }}>
        {chats().map(({ title, initialMessages, draft, reply }) => (
          <WhatsappConversation key={title} title={title} initialMessages={initialMessages.map(toWhatsappMessage)}
            messages={draft ? [
              { ...toWhatsappMessage(draft), typingDuration: documentsUserTypingDuration },
              { ...toWhatsappMessage(reply), typingDuration: documentsAssistantTypingDuration },
            ] : [{ ...toWhatsappMessage(reply), typingDuration: ticketTypingDuration }]}
            playing={draft ? playDocuments : playRequest}
            startDelay={draft ? documentsStartDelay : ticketStartDelay}
            hideOnMobile={!draft}
            onComplete={draft ? undefined : () => setPlayDocuments(true)} />
        ))}
      </Box>
    </ThemeProvider>
  )
}

function toWhatsappMessage({ from, text, time, file }: ChatMessage): WhatsappMessageData {
  return { message: text, sender: from === 'resident' ? 'User' : 'Other', time, file }
}
