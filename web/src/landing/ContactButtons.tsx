import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/design-system/icon/Icon'

const keyboardFocus = { '&:focus-visible': { outline: '2px solid', outlineOffset: 3, outlineColor: 'primary.main' } } as const

export type ContactButtonsProps = {
  /** The WhatsApp conversation of the page; null hides its button. */
  whatsAppUrl: string | null
  /** The page that books a meeting; null hides its button, until the address is given. */
  meetingUrl: string | null
  /** The text of the WhatsApp button. */
  label?: string
  /** A link to the part of the page that says more. */
  more?: { href: string; label: string }
  /** The WhatsApp button outlined, for a section that is not the main call of the page. */
  quiet?: boolean
}

/** The ways to start a conversation with the sales team: WhatsApp and, beside it, a meeting. */
export function ContactButtons({ whatsAppUrl, meetingUrl, label, more, quiet }: ContactButtonsProps): ReactElement | null {
  const { t } = useTranslation()
  if (!whatsAppUrl && !meetingUrl && !more) return null
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} useFlexGap spacing={1.5} sx={{
      flexWrap: 'wrap', alignItems: { sm: 'center' }, alignSelf: { sm: 'flex-start' },
      '& > a': { whiteSpace: 'nowrap' },
    }}>
      {whatsAppUrl && (
        <Button href={whatsAppUrl} variant={quiet ? 'outlined' : 'contained'} size="large"
          startIcon={<Icon name="WhatsApp" size={20} />} sx={keyboardFocus}>
          {label ?? t('Talk to the sales team')}
        </Button>
      )}
      {meetingUrl && (
        <Button href={meetingUrl} variant="outlined" size="large" data-landing-meeting
          startIcon={<Icon name="Calendar" size={20} />} sx={keyboardFocus}>
          {t('Schedule a meeting')}
        </Button>
      )}
      {more && <Button href={more.href} variant="outlined" size="large" sx={{ ...keyboardFocus, bgcolor: 'background.paper' }}>{more.label}</Button>}
    </Stack>
  )
}
