import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router'
import { Card } from '../../design-system/card/Card'

type NoticePanelProps = {
  /** The notice itself, or the form that writes one. */
  children: ReactNode
  /** What goes at its side: who receives it and, while writing, how it arrives. */
  aside: ReactNode
  asideLabel: string
}

/**
 * The frame of the open notice and of the form: the content and, at its side on a wide screen, a narrow column set
 * apart by a line. On a phone the column goes under the content, and the way back to the list goes on top.
 */
export function NoticePanel({ children, aside, asideLabel }: NoticePanelProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Stack spacing={1.5}>
      <Link component={RouterLink} to="/notices" variant="body2" sx={{ display: { lg: 'none' }, width: 'fit-content', color: 'text.secondary', textUnderlineOffset: 4 }}>
        <span aria-hidden="true">‹ </span>{t('Back to the notices')}
      </Link>
      <Card>
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xl: 'minmax(0,1fr) minmax(0,280px)' } }}>
          <Stack spacing={2} sx={{ minWidth: 0 }}>{children}</Stack>
          {/* The colour is said again at each width: a side drawn at one width would otherwise take the colour of the text. */}
          <Stack component="aside" aria-label={asideLabel} spacing={2.5}
            sx={{ minWidth: 0, borderTop: { xs: 1, xl: 0 }, borderLeft: { xl: 1 }, borderColor: { xs: 'divider', xl: 'divider' }, pt: { xs: 2.5, xl: 0 }, pl: { xl: 2.5 } }}>
            {aside}
          </Stack>
        </Box>
      </Card>
    </Stack>
  )
}
