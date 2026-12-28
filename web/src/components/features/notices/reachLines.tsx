import type { ReactNode } from 'react'
import Link from '@mui/material/Link'
import { Link as RouterLink } from 'react-router'
import { t } from '../../../i18n'
import type { NoticeDelivery, NoticeReach } from '../../../api/types'
import type { ReachLine } from './ReachSummary'

/** Where the team registers the phones that are missing: the units, on the filter of who has none. */
export const missingPhones = '/units?filter=MissingPhone'

const registerPhones = (): ReactNode => (
  <Link component={RouterLink} to={missingPhones} variant="body2" sx={{ fontWeight: 600, textUnderlineOffset: 4 }}>{t('Register phones')}</Link>
)

const people = (reached: number, all: number) => t('{{reached}} of {{count}} people', { reached, count: all })

/** The reasons of a line, the ones that have nobody left out, joined by commas. */
const reasons = (...parts: (string | false)[]) => parts.filter(Boolean).join(', ') || undefined

/**
 * Who a notice sent now would go to, counted by the API with the rule of the sending.
 * @remarks Without e-mail on the server, who has no phone does not get the notice, and the line says so.
 */
export function reachAhead(reach: NoticeReach): { total: string; lines: ReachLine[] } {
  const all = reach.byPhone + reach.noPhone
  const noPhone = reach.noPhone > 0 && t('{{count}} without a phone', { count: reach.noPhone })
  const titleOnly = reach.byEmail - reach.noPhone
  const action = reach.noPhone > 0 ? registerPhones() : undefined
  const second: ReachLine[] = reach.emailOn
    ? reach.byEmail > 0
      ? [{ count: reach.byEmail, label: t('by e-mail'), note: reasons(noPhone, titleOnly > 0 && t('{{count}} get only the title on WhatsApp', { count: titleOnly })), action }]
      : []
    : reach.noPhone > 0 ? [{ count: reach.noPhone, label: t('do not receive'), note: reasons(noPhone), action }] : []
  return {
    total: people(reach.emailOn ? all : reach.byPhone, all),
    lines: [{ count: reach.byPhone, label: t('by WhatsApp') }, ...second],
  }
}

/**
 * Who a notice went to. The API knows who the notice was sent to, not who read it, so nothing here says read: of the
 * e-mail it only says it was sent.
 * @remarks Until WhatsApp confirms each delivery, the line says who gets the text only when they next write.
 */
export function reachDone(delivery: NoticeDelivery): { total: string; lines: ReachLine[] } {
  const byPhone = delivery.sent + delivery.waiting
  const all = byPhone + delivery.failed + delivery.noPhone
  const failed = delivery.failed > 0 && t('{{count}} failed on WhatsApp', { count: delivery.failed })
  const noPhone = delivery.noPhone > 0 && t('{{count}} without a phone', { count: delivery.noPhone })
  const action = delivery.noPhone > 0 ? registerPhones() : undefined
  const mailed = delivery.emailed + delivery.emailFailed > 0
  return {
    total: people(all - delivery.missed, all),
    lines: [
      { count: byPhone, label: t('by WhatsApp'), note: delivery.waiting > 0 ? t('{{count}} receive when they next write', { count: delivery.waiting }) : undefined },
      ...(mailed ? [{ count: delivery.emailed, label: t('by e-mail'), note: reasons(failed, noPhone, delivery.emailFailed > 0 && t('{{count}} e-mails failed', { count: delivery.emailFailed })), action }] : []),
      // With an e-mail line above, the reasons and the way to fix them are already there.
      ...(delivery.missed > 0 ? [{ count: delivery.missed, label: t('did not receive'), note: mailed ? undefined : reasons(failed, noPhone), action: mailed ? undefined : action }] : []),
    ],
  }
}
