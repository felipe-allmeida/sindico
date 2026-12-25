import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import MuiPagination from '@mui/material/Pagination'
import { useTheme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icon/Icon'

/** How many lines a page of a long list shows. */
export const pageSize = 20

/** The lines of one page of a list, counted from 1. */
export function pageOf<T>(items: readonly T[], page: number, perPage: number = pageSize): T[] {
  return items.slice((page - 1) * perPage, page * perPage)
}

/**
 * The page a list is on, which goes back to the first when what the list shows changes: `key` is the filter and the
 * search written as one text.
 */
export function usePage(key: string): [number, (page: number) => void] {
  const [state, setState] = useState({ key, page: 1 })
  return [state.key === key ? state.page : 1, (page) => setState({ key, page })]
}

export type PagerProps = {
  /** What the pages are of, for a screen reader, such as "Pages of the people". */
  label: string
  /** The page shown, from 1. */
  page: number
  /** How many lines the whole list has. */
  total: number
  perPage?: number
  onChange: (page: number) => void
}

/**
 * The end of a long list: which lines are shown out of how many, the numbers of the pages and the arrows. On a phone
 * the numbers give way to "1 of 28" between the arrows. Nothing when the whole list fits in one page.
 */
export function Pager({ label, page, total, perPage = pageSize, onChange }: PagerProps): ReactElement | null {
  const { t } = useTranslation()
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const pages = Math.ceil(total / perPage)
  if (pages <= 1) return null
  const from = (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)

  if (!wide) {
    const arrow = { width: 44, height: 44, color: 'text.primary' } as const
    return (
      <Box component="nav" aria-label={label} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
        <IconButton aria-label={t('Previous page')} disabled={page <= 1} onClick={() => onChange(page - 1)} sx={arrow}><Icon name="Back" size={22} /></IconButton>
        <Typography variant="body2" aria-current="page" sx={{ minWidth: 72, textAlign: 'center', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
          {t('{{page}} of {{pages}}', { page, pages })}
        </Typography>
        <IconButton aria-label={t('Next page')} disabled={page >= pages} onClick={() => onChange(page + 1)} sx={arrow}><Icon name="Chevron" size={22} /></IconButton>
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{t('{{from}} to {{to}} of {{total}}', { from, to, total })}</Typography>
      <MuiPagination aria-label={label} count={pages} page={page} onChange={(_event, next) => onChange(next)} color="primary" shape="rounded"
        getItemAriaLabel={(type, number, selected) => {
          if (type === 'page') return selected ? t('Page {{page}}, the one open', { page: number }) : t('Go to page {{page}}', { page: number })
          return type === 'next' ? t('Next page') : t('Previous page')
        }} />
    </Box>
  )
}
