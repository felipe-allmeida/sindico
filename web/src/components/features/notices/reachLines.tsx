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

/** Who a notice sent now would go to, counted by the API with the rule of the sending. */
export function reachAhead(reach: NoticeReach): { total: string; lines: ReachLine[] } {
  return {
    total: people(reach.byPhone, reach.byPhone + reach.noPhone),
    lines: [
      { count: reach.byPhone, label: t('by WhatsApp') },
      ...(reach.noPhone > 0 ? [{ count: reach.noPhone, label: t('do not receive'), note: t('{{count}} without a phone', { count: reach.noPhone }), action: registerPhones() }] : []),
    ],
  }
}

/**
 * Who a notice went to. The API knows who the notice was sent to, not who read it, so nothing here says read.
 * @remarks Until WhatsApp confirms each delivery, the line says who gets the text only when they next write.
 */
export function reachDone(delivery: NoticeDelivery): { total: string; lines: ReachLine[] } {
  const byPhone = delivery.sent + delivery.waiting
  const missed = delivery.failed + delivery.noPhone
  const why = [
    delivery.failed > 0 ? t('{{count}} failed on WhatsApp', { count: delivery.failed }) : '',
    delivery.noPhone > 0 ? t('{{count}} without a phone', { count: delivery.noPhone }) : '',
  ].filter(Boolean).join(', ')
  return {
    total: people(byPhone, byPhone + missed),
    lines: [
      { count: byPhone, label: t('by WhatsApp'), note: delivery.waiting > 0 ? t('{{count}} receive when they next write', { count: delivery.waiting }) : undefined },
      ...(missed > 0 ? [{ count: missed, label: t('did not receive'), note: why, action: delivery.noPhone > 0 ? registerPhones() : undefined }] : []),
    ],
  }
}
