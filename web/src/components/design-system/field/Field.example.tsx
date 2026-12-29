import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Input } from '../input/Input'
import { Select } from '../select/Select'
import { Textarea } from '../textarea/Textarea'
import { Field } from './Field'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'forms', order: 10 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Field, Input, Textarea, Select" use={t('Input and Textarea go inside a Field, which gives them the label, the hint and the error. Select brings its own label. A screen never styles a field by hand.')}>
      <Field label={t('Name')} htmlFor="design-name" hint={t('As it is written on the door.')}>
        <Input id="design-name" placeholder="Marina Duarte" />
      </Field>
      <Field label={t('E-mail')} htmlFor="design-mail" error={t('Enter a valid e-mail.')}>
        <Input id="design-mail" aria-invalid defaultValue="marina@" />
      </Field>
      <Select id="design-unit" label={t('Unit')} defaultValue="302" options={[{ value: '301', label: '301' }, { value: '302', label: '302' }]} />
      <Field label={t('Note')} htmlFor="design-note">
        <Textarea id="design-note" rows={2} />
      </Field>
    </Piece>
  )
}
