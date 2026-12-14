import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ComponentProps, ReactElement } from 'react'

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'size'> & { sx?: SxProps<Theme> }

/**
 * A box to tick, with its text beside it. The box is the one of the browser in the colour of the theme, so a
 * form library that sets it through its ref, defaults included, shows what it set.
 */
export function Checkbox({ children, sx, ...input }: CheckboxProps): ReactElement {
  return (
    <Box component="label" sx={[{ display: 'flex', alignItems: 'center', gap: 1, typography: 'body1', cursor: 'pointer' }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box component="input" type="checkbox" {...input}
        sx={{ width: 18, height: 18, m: 0, flex: 'none', accentColor: 'var(--mui-palette-primary-main)', cursor: 'inherit' }} />
      {children}
    </Box>
  )
}
