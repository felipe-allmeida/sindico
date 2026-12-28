import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Conversation } from '../../../api/types'
import { daysBetween, relativeDay, shortDate, todayISO, whenLabel } from '../../../lib/dates'
import { initials } from '../../../lib/labels'
import { Avatar } from '../../design-system/avatar/Avatar'
import { Icon } from '../../design-system/icon/Icon'
import { toneColor } from '../../design-system/status-tag/StatusTag'
import { outcomeMark } from './outcome'

export type ConversationRowProps = {
  conversation: Conversation
  /** The name of the person, when the reader may see it. */
  name: string
  /** The units of the person, in words. */
  place: string
  /** The address that opens it, keeping the filter and the search of the list. */
  to: string
  /** The conversation open beside the list. */
  selected?: boolean
}

/** The day of a conversation as a list says it: today, yesterday, and the date itself before that. */
function dayOf(instant: string, now: Date = new Date()): string {
  const [day, today] = [todayISO(new Date(instant)), todayISO(now)]
  return daysBetween(day, today) <= 1 ? relativeDay(day, today) : shortDate(day)
}

/**
 * One conversation in a list, in two lines, which opens it: the person and how the last ask ended; under them the unit,
 * the last message the person wrote and the day of the last message.
 */
export function ConversationRow({ conversation, name, place, to, selected = false }: ConversationRowProps): ReactElement {
  const { t } = useTranslation()
  const mark = conversation.lastOutcome ? outcomeMark[conversation.lastOutcome] : null
  const said = conversation.lastText || t('Message without text, such as an audio.')

  return (
    <Box component="li" sx={{ '& + &': { borderTop: 1, borderColor: 'divider' } }}>
      <MuiLink component={RouterLink} to={to} underline="none" aria-current={selected ? 'page' : undefined}
        sx={{
          display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 62, px: 2, py: 1.25, color: 'text.primary',
          '&:hover, &[aria-current="page"]': { bgcolor: 'primary.soft' },
          // The initials sit on the colour of the row open, so their circle turns to the colour of the page.
          '&:hover .MuiAvatar-root, &[aria-current="page"] .MuiAvatar-root': { bgcolor: 'background.paper' },
        }}>
        <Avatar alt="">{initials(name)}</Avatar>
        <Box component="span" sx={{ minWidth: 0, flex: 1 }}>
          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography component="b" noWrap sx={{ minWidth: 0, flex: 1, fontWeight: 600 }}>{name}</Typography>
            {/* The words say how it ended; the colour only repeats them. */}
            {mark && (
              <Box component="span" role="img" aria-label={mark.label()} title={mark.label()} sx={{ display: 'flex', flex: 'none', color: toneColor[mark.tone] ?? 'text.secondary' }}>
                <Icon name={mark.icon} size={18} />
              </Box>
            )}
          </Box>
          <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
            <Typography component="span" variant="caption" noWrap sx={{ minWidth: 0, flex: 1, color: 'text.secondary' }}>
              {[place, said].filter(Boolean).join(' · ')}
            </Typography>
            <Typography component="span" variant="caption" title={whenLabel(conversation.lastAt)} sx={{ flex: 'none', color: 'text.secondary', whiteSpace: 'nowrap' }}>
              {dayOf(conversation.lastAt)}
            </Typography>
          </Box>
        </Box>
      </MuiLink>
    </Box>
  )
}
