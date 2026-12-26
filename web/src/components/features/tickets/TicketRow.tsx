import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { TicketLine } from '../../../api/types'
import { initials } from '../../../lib/labels'
import { visuallyHidden } from '../../../theme/theme'
import { Icon, type IconName } from '../../design-system/icon/Icon'
import { deadlineOf, lastWords, placeOf, standingLabel, standingOf, wroteBack, type Standing } from './line'

export type TicketRowProps = {
  line: TicketLine
  /** The team reads who opened the request, its unit and "no answer"; the person who opened it, "waiting for an answer". */
  team?: boolean
  /** The address that opens it, keeping the filters and the search of the list; by default the request alone. */
  to?: string
  /** The request open beside the list. */
  selected?: boolean
}

const icons: Record<Standing, { name: IconName; color: string }> = {
  urgent: { name: 'Alert', color: 'error.main' },
  late: { name: 'Clock', color: 'error.main' },
  waiting: { name: 'Circle', color: 'warning.main' },
  answered: { name: 'Reply', color: 'text.secondary' },
  resolved: { name: 'Done', color: 'success.main' },
}

/**
 * One request in the list, in two lines of text that open it, as in an inbox: the subject and an icon of how it
 * stands; under them the unit, the start of the last message and until when the team has to answer. For the team the
 * initials of who opened it come first, and a blue dot before the subject says the person wrote again after an answer.
 * @remarks Only urgent and late are red, and each icon has its name for who does not see it. No card, no dividing
 * line and no coloured tag: the row open beside the list gets a rounded background.
 */
export function TicketRow({ line, team = false, to = `/tickets/${line.ticket.id}`, selected = false }: TicketRowProps): ReactElement {
  const { t } = useTranslation()
  const { ticket } = line
  const standing = standingOf(ticket)
  const icon = icons[standing]
  const due = deadlineOf(line)
  const under = [team ? placeOf(line) : '', lastWords(line)].filter(Boolean).join(' · ')

  return (
    <Box component="li" sx={{ display: 'block' }}>
      <Box component={RouterLink} to={to} aria-current={selected ? 'page' : undefined} sx={{
        display: 'flex', alignItems: 'center', gap: 1.25, minHeight: { xs: 62, md: 54 }, px: 1, py: 0.75, borderRadius: 1.5,
        color: 'text.primary', textDecoration: 'none', '&:hover, &[aria-current="page"]': { bgcolor: 'primary.soft' },
      }}>
        {team && (
          <Box component="span" aria-hidden sx={{
            flex: 'none', width: 32, height: 32, borderRadius: 999, display: 'grid', placeItems: 'center', typography: 'caption', fontWeight: 600,
            bgcolor: 'action.hover', color: 'text.secondary',
          }}>{initials(line.openerName ?? '')}</Box>
        )}
        <Box component="span" sx={{ minWidth: 0, flex: 1 }}>
          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            {team && wroteBack(ticket) && (
              <Box component="span" sx={{ flex: 'none', width: 8, height: 8, borderRadius: 999, bgcolor: 'primary.main' }}>
                <Box component="span" sx={visuallyHidden}>{t('Wrote again after the answer')}</Box>
              </Box>
            )}
            <Typography component="b" variant="body2" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>{ticket.subject}</Typography>
            <Box component="span" role="img" aria-label={standingLabel(standing, team)} sx={{ flex: 'none', display: 'flex', color: icon.color }}>
              <Icon name={icon.name} size={18} />
            </Box>
          </Box>
          <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
            <Typography component="span" variant="caption" noWrap sx={{ flex: 1, minWidth: 0, color: 'text.secondary' }}>{under}</Typography>
            <Typography component="span" variant="caption" sx={{
              flex: 'none', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: due.late ? 'error.main' : 'text.secondary', fontWeight: due.late ? 600 : 400,
            }}>{due.text}</Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
