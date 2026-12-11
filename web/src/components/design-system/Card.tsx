import MuiCard from '@mui/material/Card'
import type { CardProps as MuiCardProps } from '@mui/material/Card'
import CardActions from '@mui/material/CardActions'
import CardContent from '@mui/material/CardContent'
import CardHeader, { cardHeaderClasses } from '@mui/material/CardHeader'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { Button } from './Button'
import type { ButtonProps } from './Button'

type CardAction = Pick<ButtonProps, 'disabled' | 'aria-label'> & {
  label: string
  onClick: NonNullable<ButtonProps['onClick']>
}

export type CardProps = Pick<MuiCardProps, 'variant'> & {
  title?: string
  headingLevel?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  children: ReactNode
  action?: CardAction
  actions?: ReactNode
}

export function Card({
  title, headingLevel = 'h2', children, action, actions, variant = 'outlined',
}: CardProps): ReactElement {
  return (
    <MuiCard variant={variant}>
      {(title || action) && (
        <CardHeader
          disableTypography
          title={title && <Typography component={headingLevel} variant="h6">{title}</Typography>}
          action={action && (
            <Button
              type="button"
              variant="text"
              onClick={action.onClick}
              disabled={action.disabled}
              aria-label={action['aria-label']}
            >
              {action.label}
            </Button>
          )}
          sx={{
            justifyContent: 'space-between',
            gap: 1,
            [`& .${cardHeaderClasses.content}`]: { minWidth: 0, overflowWrap: 'anywhere' },
            [`& .${cardHeaderClasses.action}`]: { m: 0, alignSelf: 'flex-start', whiteSpace: 'nowrap' },
          }}
        />
      )}
      <CardContent>{children}</CardContent>
      {actions != null && <CardActions>{actions}</CardActions>}
    </MuiCard>
  )
}
