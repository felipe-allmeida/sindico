import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'

export type PageHeaderProps = {
  title: ReactNode
  description?: ReactNode
  /** The main action of the screen. */
  children?: ReactNode
}

/** The name of a screen, a line about it and its main action. */
export function PageHeader({ title, description, children }: PageHeaderProps): ReactElement {
  return (
    <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
      <div>
        <Typography variant="display" component="h1">{title}</Typography>
        {description && <Typography sx={{ color: 'text.secondary' }}>{description}</Typography>}
      </div>
      {children}
    </Box>
  )
}
