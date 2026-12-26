import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../design-system/icon/Icon'
import { announcedBody, leftOnPanel } from './noticeMessage'

type MessagePreviewProps = {
  condoName: string
  title: string
  body: string
  /** The names of the files chosen, in order. The first goes with the message. */
  files: string[]
}

/** The address of the notices on the panel, as the message carries it. */
const panelAddress = () => `${window.location.origin}${import.meta.env.BASE_URL}notices`

/**
 * The notice as it arrives on WhatsApp, in one message: the first file, the name of the building, the title and the
 * text, with the same cut the API makes in a long text.
 */
export function MessagePreview({ condoName, title, body, files }: MessagePreviewProps): ReactElement {
  const { t } = useTranslation()
  const { text, cut } = announcedBody(body)
  const left = leftOnPanel(cut, files.length)
  const leftText = { text: t('The full text is on the panel'), files: t('The other files are on the panel'), both: t('The full text and the other files are on the panel') }

  return (
    <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.raised' }}>
      <Typography component="div" variant="body2"
        sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'background.paper', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {files[0] && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: 'background.raised', color: 'text.secondary' }}>
            <Icon name="Attachment" size={18} />{files[0]}
          </Box>
        )}
        <Box component="strong" sx={{ fontWeight: 600 }}>📢 {t('Notice from {{condo}}', { condo: condoName })}</Box>
        <span><Box component="strong" sx={{ fontWeight: 600 }}>{t('Subject:')}</Box> {title.trim() || t('Title of the notice')}</span>
        <span><Box component="strong" sx={{ fontWeight: 600, display: 'block' }}>{t('Message:')}</Box>{text || t('The text of the notice shows here.')}</span>
        {left && <span>{leftText[left]}: {panelAddress()}</span>}
        <em>{t('To talk to the building, reply to this message.')}</em>
      </Typography>
    </Box>
  )
}
