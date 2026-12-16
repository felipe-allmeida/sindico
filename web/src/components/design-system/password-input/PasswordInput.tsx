import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import OutlinedInput from '@mui/material/OutlinedInput'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icon/Icon'
import type { InputProps } from '../input/Input'

export type PasswordInputProps = Omit<InputProps, 'type'>

/**
 * A password in the MUI outline, hidden as it is typed, with a button at the end that shows it and hides it again.
 * Every attribute of the input, its ref and autoComplete included, reaches the input itself, as in Input.
 * @remarks What is typed is kept as it is, spaces at the start and at the end included: a password is never trimmed.
 */
export function PasswordInput({ sx, ref, disabled, ...input }: PasswordInputProps): ReactElement {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  return (
    <OutlinedInput
      size="small"
      fullWidth
      disabled={disabled}
      error={input['aria-invalid'] === true || input['aria-invalid'] === 'true'}
      inputRef={ref}
      inputProps={{ ...input, type: shown ? 'text' : 'password' }}
      endAdornment={(
        <InputAdornment position="end">
          <IconButton edge="end" size="small" disabled={disabled} aria-label={shown ? t('Hide password') : t('Show password')} onClick={() => setShown((now) => !now)}>
            <Icon name={shown ? 'EyeOff' : 'Eye'} size={20} />
          </IconButton>
        </InputAdornment>
      )}
      sx={sx}
    />
  )
}
