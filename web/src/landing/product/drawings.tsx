import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { phoneCorner } from '../../theme/theme'
import type { DrawnLine } from './features'

// The pieces the screens of the cards are drawn with. They illustrate the product with made-up data.

export const phoneWidth = 272

type PhoneProps = {
  children: ReactNode
  /** What shows over the top of the screen, such as a notification. */
  notice?: ReactNode
  height?: number
}

/** A phone with the WhatsApp of the building open. */
export function Phone({ children, notice, height = 500 }: PhoneProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Box sx={{
      position: 'relative', display: 'flex', flexDirection: 'column', flex: 'none', width: phoneWidth, maxWidth: '100%', height,
      bgcolor: 'background.paper', border: 11, borderTopWidth: 30, borderColor: 'common.black', borderRadius: phoneCorner,
      outline: '5px solid', outlineColor: 'primary.soft',
      '&::before': {
        content: '""', position: 'absolute', top: -20, left: '50%', translate: '-50% 0',
        width: 10, height: 10, borderRadius: 999, bgcolor: 'rail.line',
      },
    }}>
      {notice}
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', px: 1.5, pt: 1.75, pb: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <WhatsAppMark />
        <Box>
          <Typography variant="caption" component="p" sx={{ fontWeight: 600 }}>{t('Jacaranda Building')}</Typography>
          <Typography variant="caption" component="p" color="text.secondary">{t('WhatsApp of the building')}</Typography>
        </Box>
      </Stack>
      <Stack spacing={1} sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 1.25, py: 1.5 }}>{children}</Stack>
      <Typography variant="caption" component="p" aria-hidden color="text.secondary"
        sx={{ mx: 1.25, mb: 1.5, px: 1.75, py: 1, borderRadius: 999, bgcolor: 'background.raised' }}>
        {t('Message')}
      </Typography>
    </Box>
  )
}

/** The round mark of WhatsApp beside a name. */
export function WhatsAppMark(): ReactElement {
  return (
    <Box sx={{
      display: 'grid', placeItems: 'center', width: 26, height: 26, flex: 'none', borderRadius: 999,
      bgcolor: 'whatsapp.main', color: 'whatsapp.contrastText',
    }}>
      <Icon name="WhatsApp" size={16} />
    </Box>
  )
}

type PhoneMessageProps = { from: 'resident' | 'assistant'; time?: string; file?: string; children: ReactNode }

/** One message of a drawn conversation: the resident at the right, the assistant at the left. */
export function PhoneMessage({ from, time, file, children }: PhoneMessageProps): ReactElement {
  const resident = from === 'resident'
  return (
    <Box sx={{
      alignSelf: resident ? 'flex-end' : 'flex-start', maxWidth: '90%', px: 1.25, py: 1, borderRadius: 1.5,
      bgcolor: resident ? 'primary.soft' : 'background.raised',
    }}>
      <Typography variant="caption" component="p">{children}</Typography>
      {file && <DrawnFile name={file} />}
      {time && <Typography variant="caption" component="p" color="text.secondary" sx={{ textAlign: 'right' }}>{time}</Typography>}
    </Box>
  )
}

/** A file as it shows inside a message or beside an obligation. */
export function DrawnFile({ name }: { name: string }): ReactElement {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.75, p: 1, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
      <Icon name="Folder" size={16} />
      <Typography variant="caption" sx={{ fontWeight: 600 }}>{name}</Typography>
    </Stack>
  )
}

/** A window of the site, with its name on the bar. */
export function SiteWindow({ name, children }: { name: string; children: ReactNode }): ReactElement {
  return (
    <Box sx={{ width: '100%', minWidth: 0, bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden' }}>
      <Box sx={{ bgcolor: 'background.raised', borderBottom: 1, borderColor: 'divider' }}><WindowBar name={name} /></Box>
      <Box sx={{ p: 2 }}>{children}</Box>
    </Box>
  )
}

/** The bar of a window: three dots and its name or address. */
export function WindowBar({ name }: { name: string }): ReactElement {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', px: 1.5, py: 1 }}>
      {[0, 1, 2].map((dot) => <Box key={dot} aria-hidden sx={{ width: 10, height: 10, flex: 'none', borderRadius: 999, bgcolor: 'idle' }} />)}
      <Typography variant="caption" noWrap color="text.secondary" sx={{ mx: 'auto', px: 2, py: 0.25, borderRadius: 0.75, bgcolor: 'background.paper' }}>
        {name}
      </Typography>
    </Stack>
  )
}

/** The name of a drawn screen. It is not a heading of the page, whose outline ends at the name of the card. */
export function DrawnTitle({ children }: { children: ReactNode }): ReactElement {
  return <Typography variant="body1" component="p" sx={{ fontWeight: 600, mb: 1.5 }}>{children}</Typography>
}

/** Lines of a drawn screen, with a rule between them. */
export function DrawnLines({ lines }: { lines: readonly DrawnLine[] }): ReactElement {
  return (
    <Box component="ul" role="list" sx={{ '& > li + li': { borderTop: 1, borderColor: 'divider', mt: 1.25, pt: 1.25 } }}>
      {lines.map(({ name, detail, status, tone = 'off' }) => (
        <Box component="li" key={name} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 1.5, rowGap: 0.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography>
            {detail && <Typography variant="caption" component="p" color="text.secondary">{detail}</Typography>}
          </Box>
          {status && <StatusTag tone={tone}>{status}</StatusTag>}
        </Box>
      ))}
    </Box>
  )
}

/** The paper a drawing sits on. */
export function Sheet({ children }: { children: ReactNode }): ReactElement {
  return <Box sx={{ width: '100%', minWidth: 0, bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1.5, p: 2.5 }}>{children}</Box>
}
