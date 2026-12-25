import Box from '@mui/material/Box'
import type { Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useId, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Field } from '../../design-system/field/Field'
import { Filters } from '../../design-system/filters/Filters'
import { Input } from '../../design-system/input/Input'
import { SearchField } from '../../design-system/search-field/SearchField'
import { Select } from '../../design-system/select/Select'
import { auditPeriodOptions, auditPeriods, openingPeriod, whoOptions, type AuditPeriod } from './auditFilters'

/** One more filter of a tab, after the period and who: the screen and the action of the changes, or what was opened. */
export type AuditChoice = {
  /** The key of the filter in the address. */
  name: string
  label: string
  /** The option that filters by nothing: "All the screens". */
  all: string
  value: string
  options: readonly { value: string; label: string }[]
}

/** The filters every tab of the audit has, as the address keeps them. */
export type AuditFilterValues = {
  period: AuditPeriod
  /** The first and the last day of a period set by hand, as YYYY-MM-DD, or empty. */
  from: string
  to: string
  /** Who did it, by the choice of the filter, or empty for everyone. */
  who: string
  q: string
}

export type AuditBarProps = {
  filters: AuditFilterValues
  choices: readonly AuditChoice[]
  /** What the search looks for: "Person, item or value". */
  search: string
  /** How many lines the filters leave; unknown while the first answer has not come. */
  total: number | undefined
  /** Writes filters in the address; the list goes back to its first page. */
  onFilter: (values: Record<string, string>) => void
  onClear: () => void
}

/**
 * The search and the filters over a list of the audit, and how many records they leave. On a wide screen the filters
 * are in a row beside the search; on a phone they open in a sheet from below.
 */
export function AuditBar({ filters, choices, search, total, onFilter, onClear }: AuditBarProps): ReactElement {
  const { t } = useTranslation()
  const id = useId()
  const phone = useMediaQuery((theme: Theme) => theme.breakpoints.down('md'), { noSsr: true })
  const active = [filters.period !== openingPeriod, filters.who !== '', ...choices.map((choice) => choice.value !== '')].filter(Boolean).length
  const narrowed = active > 0 || filters.q !== ''
  const counted = total === undefined ? '' : t('{{count}} records', { count: total })
  // In the row the choice says what it filters; in the sheet each field has its name over it.
  const field = { hideLabel: !phone, fullWidth: phone } as const
  const date = (name: 'from' | 'to', label: string, limits: { min?: string; max?: string }) => (
    <Box sx={{ flex: phone ? undefined : '0 0 160px' }}>
      <Field label={label} htmlFor={`${id}-${name}`}>
        <Input id={`${id}-${name}`} type="date" value={filters[name]} {...limits} onChange={(event) => onFilter({ [name]: event.target.value })} />
      </Field>
    </Box>
  )

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 1.5 }}>
        <Box sx={{ display: 'flex', flex: '1 1 220px', minWidth: 0, order: { xs: 0, md: 1 } }}>
          <SearchField label={search} value={filters.q} onChange={(q) => onFilter({ q })} />
        </Box>
        <Filters label={t('Filters')} active={active} result={total === undefined ? t('See the records') : t('See {{count}} records', { count: total })}>
          <Select label={t('Period')} {...field} value={filters.period} options={auditPeriodOptions()}
            onChange={(period) => onFilter({ period: period === openingPeriod ? '' : auditPeriods.find((p) => p === period) ?? '', from: '', to: '' })} />
          {filters.period === 'custom' && date('from', t('From'), { max: filters.to || undefined })}
          {filters.period === 'custom' && date('to', t('To'), { min: filters.from || undefined })}
          <Select label={t('Who')} {...field} value={filters.who} options={[{ value: '', label: t('All the people') }, ...whoOptions()]} onChange={(who) => onFilter({ who })} />
          {choices.map((choice) => (
            <Select key={choice.name} label={choice.label} {...field} value={choice.value} options={[{ value: '', label: choice.all }, ...choice.options]}
              onChange={(value) => onFilter({ [choice.name]: value })} />
          ))}
        </Filters>
      </Box>
      <Box role="status" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, minHeight: 32 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{counted}</Typography>
        {narrowed && <Button type="button" variant="text" size="small" onClick={onClear}>{t('Clear filters')}</Button>}
      </Box>
    </>
  )
}
