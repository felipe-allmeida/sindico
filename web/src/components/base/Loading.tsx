import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

export type LoadingProps = { label?: string }

/** Says that something is on its way. */
export function Loading({ label }: LoadingProps): ReactElement {
  const { t } = useTranslation()
  return <p role="status" className="py-6 text-muted">{label ?? t('Loading…')}</p>
}
