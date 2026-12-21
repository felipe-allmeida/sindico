import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/design-system/icon/Icon'

const keyboardFocus = { outline: '2px solid', outlineOffset: 3 } as const

/** The colours of the buttons on the dark band (hero and footer) and on the surface of a section. */
const tones = {
  rail: {
    whatsApp: {
      bgcolor: 'rail.contrastText', color: 'rail.main',
      '&:hover': { bgcolor: 'rail.contrastText', opacity: 0.9 },
      '&:focus-visible': { ...keyboardFocus, outlineColor: 'rail.contrastText' },
    },
    meeting: {
      color: 'rail.contrastText', borderColor: 'rail.contrastText',
      '&:hover': { borderColor: 'rail.contrastText', bgcolor: 'rail.soft' },
      '&:focus-visible': { ...keyboardFocus, outlineColor: 'rail.contrastText' },
    },
  },
  surface: {
    whatsApp: { '&:focus-visible': { ...keyboardFocus, outlineColor: 'primary.main' } },
    meeting: { '&:focus-visible': { ...keyboardFocus, outlineColor: 'primary.main' } },
  },
} as const

export type ContactButtonsProps = {
  /** The WhatsApp conversation of the page; null hides its button. */
  whatsAppUrl: string | null
  /** The page that books a meeting; null hides its button, until the address is given. */
  meetingUrl: string | null
  /** The text of the WhatsApp button. */
  label?: string
  /** Where the buttons sit: on the dark band or on a section. */
  tone?: keyof typeof tones
  /** The WhatsApp button outlined, for a section that is not the main call of the page. */
  quiet?: boolean
}

/** The ways to start a conversation with the sales team: WhatsApp and, beside it, a meeting. */
export function ContactButtons({ whatsAppUrl, meetingUrl, label, tone = 'surface', quiet }: ContactButtonsProps): ReactElement | null {
  const { t } = useTranslation()
  if (!whatsAppUrl && !meetingUrl) return null
  const colours = tones[tone]
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} useFlexGap spacing={1.5} sx={{
      flexWrap: 'wrap', alignItems: { sm: 'center' }, alignSelf: { sm: 'flex-start' },
      '& > a': { whiteSpace: 'nowrap' },
    }}>
      {whatsAppUrl && (
        <Button href={whatsAppUrl} variant={quiet ? 'outlined' : 'contained'} size="large"
          startIcon={<Icon name="WhatsApp" size={20} />} sx={colours.whatsApp}>
          {label ?? t('Talk on WhatsApp')}
        </Button>
      )}
      {meetingUrl && (
        <Button href={meetingUrl} variant="outlined" size="large" data-landing-meeting
          startIcon={<Icon name="Calendar" size={20} />} sx={colours.meeting}>
          {t('Schedule a meeting')}
        </Button>
      )}
    </Stack>
  )
}
