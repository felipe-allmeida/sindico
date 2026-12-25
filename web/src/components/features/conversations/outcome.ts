import { t } from '../../../i18n'
import type { ChatOutcome } from '../../../api/types'
import type { IconName } from '../../design-system/icon/Icon'
import type { Tone } from '../../design-system/status-tag/StatusTag'

/** How an ask to the assistant ended, as a list shows it: the icon, the colour of the state and the words a screen reader says. */
export const outcomeMark: Record<ChatOutcome, { icon: IconName; tone: Tone; label: () => string }> = {
  Answered: { icon: 'Check', tone: 'off', label: () => t('Answered by the assistant') },
  NoAnswer: { icon: 'Help', tone: 'wait', label: () => t('No answer') },
  RequestOpened: { icon: 'MailOpen', tone: 'bad', label: () => t('Became a request') },
}

/** The results a list of conversations is filtered by; the empty one leaves them all. */
export const outcomeFilters = ['NoAnswer', 'RequestOpened'] as const satisfies readonly ChatOutcome[]
