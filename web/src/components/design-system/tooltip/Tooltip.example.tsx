import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Link from '@mui/material/Link'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Field } from '../field/Field'
import { PasswordInput } from '../password-input/PasswordInput'
import { Tooltip } from './Tooltip'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'forms', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Tooltip" use={t('Tooltip says more about a control while the pointer or the keyboard is on it, such as why it does nothing yet. A Field takes such a small action at the end of the line of its label.')}>
      <Field label={t('Password')} htmlFor="design-password-forgot" action={(
        <Tooltip title={t('Coming soon.')}>
          <Link component="button" type="button" aria-disabled="true" underline="none" sx={{ typography: 'body2', color: 'text.disabled', cursor: 'default' }}>
            {t('Create or change the password')}
          </Link>
        </Tooltip>
      )}>
        <PasswordInput id="design-password-forgot" autoComplete="current-password" />
      </Field>
    </Piece>
  )
}
