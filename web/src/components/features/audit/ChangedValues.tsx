import Box from '@mui/material/Box'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import type { ChangedValue } from './changeLog'

/** How many values a line shows before the rest goes behind "2 more data". */
const atAGlance = 3

/**
 * What a change changed: each value as it was and as it is now, the one of now in bold. A value that was taken out is
 * said to be removed. The first three are in sight, and a button opens the rest.
 */
export function ChangedValues({ values }: { values: readonly ChangedValue[] }): ReactElement | null {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  if (values.length === 0) return null
  const shown = all ? values : values.slice(0, atAGlance)
  const hidden = values.length - shown.length

  return (
    <>
      {shown.map(({ label, before, after }) => (
        <Box key={label} component="span" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
          <Box component="span" sx={{ mr: 0.5, typography: 'caption', color: 'text.secondary' }}>{label}</Box>{' '}
          {before !== null && <Box component="span" sx={{ color: 'text.secondary' }}>{before}</Box>}
          {before !== null && after !== null && (
            <> <Box component="span" aria-hidden sx={{ color: 'text.secondary' }}>→</Box><Box component="span" sx={visuallyHidden}>{t('changed to')}</Box> </>
          )}
          {after !== null
            ? <Box component="b" sx={{ fontWeight: 600, color: 'text.primary' }}>{after}</Box>
            : <Box component="span" sx={{ color: 'text.secondary' }}> {t('(removed)')}</Box>}
        </Box>
      ))}
      {hidden > 0 && <Box sx={{ ml: -1 }}><Button type="button" variant="text" size="small" onClick={() => setAll(true)}>{t('{{count}} more data', { count: hidden })}</Button></Box>}
    </>
  )
}
