import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Field } from '../field/Field'
import { PasswordInput } from './PasswordInput'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'forms', order: 20 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="PasswordInput" use={t('The Input of a password: hidden as it is typed, with a button at the end that shows it. What is typed is never trimmed.')}>
      <Field label={t('Password')} htmlFor="design-password">
        <PasswordInput id="design-password" autoComplete="new-password" />
      </Field>
    </Piece>
  )
}
