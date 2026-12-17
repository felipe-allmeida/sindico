import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { download } from '../../../api/client'
import { logoPath } from '../../../api/queries'

export type BrandLogoProps = {
  /** The id of the stored logo. */
  id: string
  /** The name of who the logo stands for, read in its place. */
  label: string
  /** The most height the logo takes, in pixels; its width follows. */
  height: number
}

/** The logo of who provides the service, fetched with the session like any file. Nothing is drawn while it is on its way or when it fails. */
export function BrandLogo({ id, label, height }: BrandLogoProps): ReactElement | null {
  const path = logoPath(id)
  const logo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  if (!logo.data) return null
  return <Box component="img" src={logo.data} alt={label} sx={{ display: 'block', maxHeight: height, maxWidth: height * 4, objectFit: 'contain' }} />
}
