import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useState, type ReactElement, type ReactNode } from 'react'
import { visuallyHidden } from '../../../theme/theme'
import { BottomSheet } from '../bottom-sheet/BottomSheet'
import { Button } from '../button/Button'
import { Icon } from '../icon/Icon'

export type FiltersProps = {
  /** The name of the button and of the sheet, such as "Filters". */
  label: string
  /** How many filters are on, shown on the button; zero shows none. */
  active: number
  /** The button at the foot of the sheet, which says how many results there are, such as "See 56 records". */
  result: string
  /** The fields of the filters, each with its own name. The search is not one of them: it stays in sight, beside this piece. */
  children: ReactNode
}

/**
 * The filters of a list other than the search. On a wide screen they sit in a row. On a phone a button beside the search,
 * with the number of filters that are on, opens them in a sheet from below, and the button at its foot says how many
 * results there are and closes it.
 * @remarks The fields are drawn once, in the row or in the sheet, so each keeps a single name on the page.
 */
export function Filters({ label, active, result, children }: FiltersProps): ReactElement {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true })
  const [open, setOpen] = useState(false)

  if (!phone) return <Box role="group" aria-label={label} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 1.5 }}>{children}</Box>

  return (
    <>
      <ButtonBase aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} sx={{
        position: 'relative', flex: 'none', width: 44, height: 44, borderRadius: 1, border: 1, borderColor: active > 0 || open ? 'primary.main' : 'divider',
        bgcolor: 'background.paper', color: active > 0 ? 'primary.main' : 'text.primary',
      }}>
        <Icon name="Filter" size={22} />
        <Box component="span" sx={visuallyHidden}>{label}</Box>
        {active > 0 && (
          <Box component="span" sx={{
            position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, px: 0.5, borderRadius: 999, display: 'grid', placeItems: 'center',
            typography: 'caption', fontWeight: 700, lineHeight: 1, bgcolor: 'primary.main', color: 'primary.contrastText',
          }}>{active}</Box>
        )}
      </ButtonBase>
      <BottomSheet open={open} onClose={() => setOpen(false)} label={label} title={label}
        action={<Button variant="contained" fullWidth onClick={() => setOpen(false)}>{result}</Button>}>
        <Box sx={{ display: 'grid', gap: 2, px: 0.5, pt: 0.5 }}>{children}</Box>
      </BottomSheet>
    </>
  )
}
