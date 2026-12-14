import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Pagination } from '../../design-system/pagination/Pagination'

/** How many lines a page of a long list shows. */
export const perPage = 10

/** A text without accents and in lower case, so a search finds "Sergio" in "Sérgio". */
export const folded = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

type PageFooterProps = {
  /** The page shown, from 1. */
  page: number
  total: number
  /** What the pages are of, for a screen reader, such as "Pages of the units". */
  label: string
  onPage: (page: number) => void
}

/** Under a long list: which lines are shown out of how many, and the way to the other pages. Nothing when all fit in one. */
export function PageFooter({ page, total, label, onPage }: PageFooterProps): ReactElement | null {
  const { t } = useTranslation()
  const pages = Math.ceil(total / perPage)
  if (pages <= 1) return null
  const from = (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, borderTop: 1, borderColor: 'divider', mt: 1.5, pt: 1.5 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('{{from}}–{{to}} of {{total}}', { from, to, total })}</Typography>
      <Pagination label={label} count={pages} page={page} onChange={(_event, next) => onPage(next)} siblingCount={0} />
    </Box>
  )
}
