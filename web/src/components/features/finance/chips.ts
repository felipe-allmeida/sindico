import type { SxProps, Theme } from '@mui/material/styles'

/**
 * The look of a choice among the screens or the accounts: a round chip, filled when it is the one chosen,
 * which is the button pressed or the link to the screen open.
 */
export const chipSx: SxProps<Theme> = {
  display: 'inline-flex', minHeight: 40, alignItems: 'center', borderRadius: 999, border: 1, borderColor: 'divider', px: 2,
  typography: 'body2', fontWeight: 600, bgcolor: 'background.paper', color: 'text.primary', textDecoration: 'none',
  '&:hover': { bgcolor: 'primary.soft' },
  // A button of MUI draws no outline by itself; the chip keeps the ring of the rest of the site.
  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
  '&[aria-pressed="true"], &[aria-current="page"]': { borderColor: 'primary.main', bgcolor: 'primary.main', color: 'primary.contrastText' },
}
