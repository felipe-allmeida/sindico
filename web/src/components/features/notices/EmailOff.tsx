import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'

/** Said beside who receives, when the server cannot send e-mail: the notice then goes only by WhatsApp. */
export function EmailOff(): ReactElement {
  const { t } = useTranslation()
  return (
    <Typography role="note" variant="caption" component="p" sx={{ color: 'text.secondary' }}>
      {t('E-mail is not set up, so the notice does not go by e-mail: who has no phone, or is refused by WhatsApp, does not get it.')}
    </Typography>
  )
}
