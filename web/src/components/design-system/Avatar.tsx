import MuiAvatar from '@mui/material/Avatar'
import type { AvatarProps as MuiAvatarProps } from '@mui/material/Avatar'
import type { ReactElement } from 'react'

export type AvatarProps = Pick<MuiAvatarProps, 'src' | 'srcSet' | 'sizes' | 'variant' | 'children'> & {
  /** The person's name, or an empty string when the same name is shown nearby. */
  alt: string
}

export function Avatar({ alt, ...props }: AvatarProps): ReactElement {
  return (
    <MuiAvatar
      {...props}
      alt={alt}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      slotProps={{ img: { 'aria-hidden': true } }}
    />
  )
}
