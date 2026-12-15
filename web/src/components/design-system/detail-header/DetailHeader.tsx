import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'

export type DetailHeaderProps = {
  /** The address of the list this item belongs to. */
  back: string
  backLabel: string
  title: ReactNode
  /** Small things on the line of the way back, after it, such as the number of the item and a menu of its actions. */
  top?: ReactNode
  children?: ReactNode
}

/** The top of a screen about one thing: the way back to the list, its name, and what is known about it. */
export function DetailHeader({ back, backLabel, title, top, children }: DetailHeaderProps): ReactElement {
  const link = <Link component={RouterLink} to={back} variant="body2" sx={{ width: 'fit-content', color: 'text.secondary', textUnderlineOffset: 4 }}>‹ {backLabel}</Link>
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
