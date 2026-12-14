import MuiAvatar from '@mui/material/Avatar'
import type { ReactElement } from 'react'
import { initials } from '../../lib/labels'

export type AvatarProps = {
  name: string
  large?: boolean
}

/** A person, by the initials of their name. */
export function Avatar({ name, large }: AvatarProps): ReactElement {
  return (
    <MuiAvatar
      aria-hidden
      sx={{
        bgcolor: 'primary.soft', color: 'primary.main', fontWeight: 700, flex: 'none',
        width: large ? 56 : 36, height: large ? 56 : 36, typography: large ? 'title' : 'caption',
      }}
    >
      {initials(name)}
    </MuiAvatar>
  )
}
