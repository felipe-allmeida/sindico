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
  children?: ReactNode
}

/** The top of a screen about one thing: the way back to the list, its name, and what is known about it. */
export function DetailHeader({ back, backLabel, title, children }: DetailHeaderProps): ReactElement {
  return (
    <Stack component="header" spacing={1}>
      <Link component={RouterLink} to={back} variant="body2" sx={{ width: 'fit-content', color: 'text.secondary', textUnderlineOffset: 4 }}>‹ {backLabel}</Link>
      <Typography variant="headline" component="h1">{title}</Typography>
      {children}
    </Stack>
  )
}
