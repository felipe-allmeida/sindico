import MuiCard from '@mui/material/Card'
import type { CardProps as MuiCardProps } from '@mui/material/Card'
import CardActions from '@mui/material/CardActions'
import CardContent from '@mui/material/CardContent'
import CardHeader, { cardHeaderClasses } from '@mui/material/CardHeader'
import Typography from '@mui/material/Typography'
import { isValidElement, type MouseEventHandler, type ReactElement, type ReactNode } from 'react'
import { Button } from '../button/Button'
import type { ButtonProps } from '../button/Button'

type CardAction = Pick<ButtonProps, 'disabled' | 'aria-label'> & {
  label: string
} & ({ onClick: MouseEventHandler<HTMLButtonElement>; to?: never } | { to: string; onClick?: never })

export type CardProps = Pick<MuiCardProps, 'variant'> & {
  title?: string
  headingLevel?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  children: ReactNode
  /** One action in the corner: a button the card draws, or something of its own, such as a status or a filter. */
  action?: CardAction | ReactElement
  actions?: ReactNode
  /** Draws the border in the brand colour, for the card that asks something of the person now. */
  highlight?: boolean
  /** Draws a line under the name, between it and what the card holds. */
  divider?: boolean
  /** A picture that fills the top of the card, from side to side. */
  media?: ReactNode
}

export function Card({
  title, headingLevel = 'h2', children, action, actions, variant = 'outlined', highlight, divider, media,
}: CardProps): ReactElement {
  return (
    <MuiCard component="section" variant={variant} sx={highlight ? { borderColor: 'primary.main' } : undefined}>
      {media}
      {(title || action) && (
        <CardHeader
          disableTypography
          title={title && <Typography component={headingLevel} variant="h6">{title}</Typography>}
          action={isValidElement(action) ? action : action && (
            <Button
              {...(action.to === undefined ? { type: 'button' as const, onClick: action.onClick } : { to: action.to })}
              variant="text"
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
            ...(divider && { borderBottom: 1, borderColor: 'divider' }),
          }}
        />
      )}
      <CardContent>{children}</CardContent>
      {actions != null && <CardActions>{actions}</CardActions>}
    </MuiCard>
  )
}
