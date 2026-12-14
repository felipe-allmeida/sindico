import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

type PlaceholderProps = {
  children: ReactNode
}

/** A dashed box that stands for some content in a sample of a layout. */
export function Placeholder({ children }: PlaceholderProps): ReactElement {
  return <Typography variant="body2" sx={{ borderRadius: 1.5, border: '1px dashed', borderColor: 'divider', p: 1.5, color: 'text.secondary' }}>{children}</Typography>
}
