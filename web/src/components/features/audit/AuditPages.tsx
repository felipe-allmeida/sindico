import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Pagination } from '../../design-system/pagination/Pagination'

/** The records asked of the server at a time; the server gives at most 100. */
export const pageSize = 50

/** The server does not tell how many records there are: a full page means there may be another one after it. */
export const pagesOf = (page: number, records: readonly unknown[] | undefined): number => (records?.length === pageSize ? page + 1 : page)

/** The pages of a list of the audit; nothing while there is only one. */
export function AuditPages({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }): ReactElement | null {
  const { t } = useTranslation()
  if (pages <= 1) return null
  return (
    <Pagination label={t('Pages of the audit')} count={pages} page={page} onChange={(_event, next) => onChange(next)}
      getItemAriaLabel={(type, number, selected) => {
        if (type === 'page') return selected ? t('Page {{page}}, the one open', { page: number }) : t('Go to page {{page}}', { page: number })
        return type === 'next' ? t('Next page') : type === 'previous' ? t('Previous page') : type === 'first' ? t('First page') : t('Last page')
      }} />
  )
}
