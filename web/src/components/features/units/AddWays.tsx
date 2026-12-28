import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { Icon } from '../../design-system/icon/Icon'
import type { AddMenuItem } from '../../design-system/add-menu/AddMenu'

type AddWaysProps = { label: string; ways: AddMenuItem[] }

/** The ways to add units laid on the screen itself, for a building or a condo that has none yet. */
export function AddWays({ label, ways }: AddWaysProps): ReactElement {
  return (
    <Box component="ul" aria-label={label} sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 1 }}>
      {ways.map((way) => (
        <Box component="li" key={way.to} sx={{ minWidth: 0 }}>
          <Box component={RouterLink} to={way.to} sx={{
            display: 'flex', alignItems: 'flex-start', gap: 1.5, height: '100%', p: 2, borderRadius: 1.5, border: 1, borderColor: 'divider',
            color: 'text.primary', textDecoration: 'none', '&:hover': { borderColor: 'primary.main', bgcolor: 'primary.soft' },
          }}>
            {way.icon && <Box component="span" sx={{ display: 'grid', color: 'primary.main', pt: 0.25 }}><Icon name={way.icon} size={22} /></Box>}
            <Box component="span" sx={{ minWidth: 0 }}>
              <Box component="b" sx={{ display: 'block', typography: 'body1', fontWeight: 600 }}>{way.label}</Box>
              {way.detail && <Box component="span" sx={{ display: 'block', typography: 'body2', color: 'text.secondary' }}>{way.detail}</Box>}
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  )
}
