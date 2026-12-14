import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

type GroupProps = {
  id: string
  title: string
  about: string
  children: ReactNode
}

/** A group of the reference, which the index on the side points to. */
export function Group({ id, title, about, children }: GroupProps): ReactElement {
  return (
    <Stack component="section" id={id} aria-labelledby={`${id}-title`} spacing={1.5} sx={{ scrollMarginTop: 16 }}>
      <Box sx={{ borderBottom: 1, borderColor: 'divider', pb: 1 }}>
        <Typography id={`${id}-title`} variant="heading" component="h2" sx={{ fontWeight: 700 }}>{title}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{about}</Typography>
      </Box>
      {children}
    </Stack>
  )
}
