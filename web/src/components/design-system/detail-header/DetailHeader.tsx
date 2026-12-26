import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { panelTop } from '../../../theme/bars'

export type DetailHeaderProps = {
  /** The address of the list this item belongs to. */
  back: string
  backLabel: string
  title: ReactNode
  /** Small things on the line of the way back, after it, such as the number of the item and a menu of its actions. */
  top?: ReactNode
  /**
   * Keeps the line of the way back, with what is after it, at the top of the screen while the page scrolls under the
   * bar of the panel, so the way back and the main action of a long item are always at hand.
   */
  pinned?: boolean
  children?: ReactNode
}

/** The top of a screen about one thing: the way back to the list, its name, and what is known about it. */
export function DetailHeader({ back, backLabel, title, top, pinned = false, children }: DetailHeaderProps): ReactElement {
  const link = <Link component={RouterLink} to={back} variant="body2" sx={{ width: 'fit-content', color: 'text.secondary', textUnderlineOffset: 4 }}>‹ {backLabel}</Link>
  if (pinned) return (
    <>
      <Box sx={{
        position: 'sticky', top: panelTop, zIndex: 5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5, minWidth: 0,
        mx: -1.75, px: 1.75, py: 1, mt: -1.75, bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider',
      }}>
        {link}{top}
      </Box>
      <Stack component="header" spacing={1}>
        <Typography variant="headline" component="h1" sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>
        {children}
      </Stack>
    </>
  )
  return (
    <Stack component="header" spacing={1}>
      {top
        ? <Box sx={{ display: 'flex', alignItems: 'center', columnGap: 1.5, minWidth: 0 }}>{link}{top}</Box>
        : link}
      <Typography variant="headline" component="h1">{title}</Typography>
      {children}
    </Stack>
  )
}
