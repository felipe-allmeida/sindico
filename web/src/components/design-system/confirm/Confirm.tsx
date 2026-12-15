import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import { useState, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, type ButtonProps } from '../button/Button'

/** How the button that asks is drawn: the main action, a neutral one, or one that removes or closes. */
export type ConfirmButton = 'primary' | 'ghost' | 'danger'

/** The look of each kind of button, in the variants of the design system's Button. */
const looks: Record<ConfirmButton, Pick<ButtonProps, 'variant' | 'color'>> = {
  primary: { variant: 'contained' },
  ghost: { variant: 'outlined', color: 'inherit' },
  danger: { variant: 'outlined', color: 'error' },
}

export type ConfirmProps = {
  label: ReactNode
  /** What a screen reader says for the button, when the label alone does not say what it acts on. */
  name?: string
  /** What happens after the yes, in one sentence. */
  question?: ReactNode
  yes: string
  as?: ConfirmButton | 'link' | 'icon'
  pending?: boolean
  onConfirm: () => void
  /**
   * Opens the question from elsewhere, such as an item of a menu: while false nothing is drawn, and the way back calls
   * onBack. Left out, the question opens from the button of the Confirm itself.
   */
  asking?: boolean
  onBack?: () => void
  sx?: SxProps<Theme>
}

/** A small action inside a line of text: underlined, the size of the text around it. */
const smallAction = { typography: 'body2', textUnderlineOffset: 4, '&:disabled': { opacity: 0.6 } }

/**
 * Something that is not taken back asks once more in the place of its own button: the button gives way
 * to the yes and the way back, and no window opens. As a link or an icon it stays small, inside a line.
 */
export function Confirm({ label, name, question, yes, as = 'danger', pending, onConfirm, asking, onBack, sx }: ConfirmProps): ReactElement {
  const { t } = useTranslation()
  const [state, setState] = useState<'still' | 'asking' | 'back'>('still')
  const small = as === 'link' || as === 'icon'
  const controlled = asking !== undefined
  const back = () => (controlled ? onBack?.() : setState('back'))

  if (controlled && !asking) return <></>
  if (!controlled && state !== 'asking') {
    const ask = { 'aria-label': name, disabled: pending, autoFocus: state === 'back', onClick: () => setState('asking') }
    if (as === 'link') return <Link component="button" type="button" {...ask} sx={[smallAction, { color: 'text.secondary' }, ...(Array.isArray(sx) ? sx : [sx])]}>{label}</Link>
    if (as === 'icon') {
      return (
        <IconButton size="small" {...ask} sx={[{ width: 24, height: 24, color: 'text.secondary', '&:hover': { bgcolor: 'error.soft', color: 'error.main' } }, ...(Array.isArray(sx) ? sx : [sx])]}>
          {label}
        </IconButton>
      )
    }
    const button = <Button {...looks[as]} {...ask}>{label}</Button>
    return sx ? <Box component="span" sx={sx}>{button}</Box> : button
  }

  const confirm = () => { setState('still'); onConfirm() }
  return (
    <Box component="span" role="group" aria-label={name}
      sx={[{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', columnGap: small ? 1.5 : 1, rowGap: small ? 0.5 : 1 }, ...(Array.isArray(sx) ? sx : [sx])]}
      onKeyDown={(event) => { if (event.key === 'Escape') back() }}>
      {question && <Typography component="span" variant="body2" sx={{ color: small ? 'text.secondary' : undefined }}>{question}</Typography>}
      {small ? (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5, whiteSpace: 'nowrap' }}>
          <Link component="button" type="button" onClick={confirm} sx={[smallAction, { fontWeight: 600, color: 'error.main' }]}>{yes}</Link>
          <Link component="button" type="button" autoFocus onClick={back} sx={[smallAction, { color: 'text.secondary' }]}>{t('Go back')}</Link>
        </Box>
      ) : (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, whiteSpace: 'nowrap' }}>
          <Button {...looks[as === 'primary' ? 'primary' : 'danger']} onClick={confirm}>{yes}</Button>
          <Button variant="outlined" color="inherit" autoFocus onClick={back}>{t('Go back')}</Button>
        </Box>
      )}
    </Box>
  )
}
