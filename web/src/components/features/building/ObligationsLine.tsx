import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

/** How the open obligations stand, in words: all up to date, or how many are overdue and due soon. */
export type ObligationsLineProps = { open: number; overdue: number; dueSoon: number }

export function ObligationsLine({ open, overdue, dueSoon }: ObligationsLineProps): ReactElement {
  const { t } = useTranslation()
  if (open === 0) return <p className="text-muted">{t('No obligations registered yet.')}</p>
  return (
    <p>
      {overdue === 0
        ? <b className="font-semibold">{t('Nothing overdue among {{count}} obligations.', { count: open })}</b>
        : <b className="font-semibold text-danger">{t('{{count}} obligations overdue.', { count: overdue })}</b>}{' '}
      {dueSoon > 0 && <span className="text-muted">{t('{{count}} due in the next 30 days.', { count: dueSoon })}</span>}
    </p>
  )
}
