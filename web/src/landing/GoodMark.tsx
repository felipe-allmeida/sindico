import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { Icon } from '../components/design-system/icon/Icon'

/** A green circle beside something the product makes better, with a check or the number of a step. */
export function GoodMark({ children }: { children?: number }): ReactElement {
  return (
    <Box aria-hidden sx={{
      display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: 999,
      bgcolor: 'success.main', color: 'common.white', typography: 'caption', fontWeight: 600,
    }}>
      {children ?? <Icon name="Check" size={16} />}
    </Box>
  )
}
