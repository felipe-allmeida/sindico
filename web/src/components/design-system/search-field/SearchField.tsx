import InputAdornment from '@mui/material/InputAdornment'
import OutlinedInput from '@mui/material/OutlinedInput'
import IconButton from '@mui/material/IconButton'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icon/Icon'

export type SearchFieldProps = {
  /** What the search looks for, said to a screen reader and shown while the field is empty. */
  label: string
  value: string
  onChange: (value: string) => void
}

/** A search over the list below it: the list narrows as the person types, and the cross empties it again. */
export function SearchField({ label, value, onChange }: SearchFieldProps): ReactElement {
  const { t } = useTranslation()
  return (
    <OutlinedInput
      type="search"
      size="small"
      value={value}
      placeholder={label}
      onChange={(event) => onChange(event.target.value)}
      inputProps={{ 'aria-label': label }}
      startAdornment={<InputAdornment position="start"><Icon name="Search" size={18} /></InputAdornment>}
      endAdornment={value ? (
        <InputAdornment position="end">
          <IconButton size="small" edge="end" aria-label={t('Clear the search')} onClick={() => onChange('')}><Icon name="Close" size={16} /></IconButton>
        </InputAdornment>
      ) : null}
      sx={{ flex: '1 1 auto', width: 'auto', minWidth: 'min(100%, 220px)', minHeight: 40, maxHeight: 48, '& input::-webkit-search-cancel-button': { display: 'none' } }}
    />
  )
}
