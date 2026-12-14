import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { ResidentKind, RosterEntry, RosterLine } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Select } from '../../design-system/select/Select'
import { kindLabel, kinds } from '../../../lib/labels'
import { corrected, toEntry } from '../../../lib/roster'

type EditLineProps = {
  line: RosterLine
  index: number
  pending: boolean
  onSave: (entry: RosterEntry) => void
  onCancel: () => void
}

export function EditLine({ line, index, pending, onSave, onCancel }: EditLineProps): ReactElement {
  const { t } = useTranslation()
  const [values, setValues] = useState(() => toEntry(line))
  const field = (name: string) => `roster-${index}-${name}`
  const set = (name: keyof RosterEntry) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues({ ...values, [name]: event.target.value })

  return (
    <Box component="form" noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, borderRadius: 1.5, bgcolor: 'background.default', p: 1.5 }} onSubmit={(event) => { event.preventDefault(); onSave(corrected(values)) }}>
      <Row spacing={1.5}>
        <Column xs={6} sm={4}>
          <Field label={t('Unit number')} htmlFor={field('number')}>
            <Input id={field('number')} autoFocus maxLength={20} value={values.number} onChange={set('number')} />
          </Field>
        </Column>
        <Column xs={6} sm={4}>
          <Field label={t('Block (optional)')} htmlFor={field('block')}>
            <Input id={field('block')} maxLength={20} value={values.block} onChange={set('block')} />
          </Field>
        </Column>
        <Column sm={4}>
          <Field label={t('Part of the building (optional)')} htmlFor={field('part')}>
            <Input id={field('part')} maxLength={20} value={values.part} onChange={set('part')} />
          </Field>
        </Column>
      </Row>
      <Row spacing={1.5}>
        <Column sm={6}>
          <Field label={t('Name')} htmlFor={field('name')}>
            <Input id={field('name')} autoComplete="off" value={values.name} onChange={set('name')} />
          </Field>
        </Column>
        <Column sm={6}>
          <Select id={field('kind')} label={t('Relation to the unit')} value={values.kind} onChange={(kind) => setValues({ ...values, kind: kind as ResidentKind | '' })}
            options={[{ value: '', label: t('Not said (enters as owner)') }, ...kinds.map((kind) => ({ value: kind, label: kindLabel(kind) }))]} />
        </Column>
        <Column sm={6}>
          <Field label={t('E-mail')} htmlFor={field('email')}>
            <Input id={field('email')} type="email" inputMode="email" autoComplete="off" value={values.email} onChange={set('email')} />
          </Field>
        </Column>
        <Column sm={6}>
          <Field label={t('Phone with WhatsApp (optional)')} htmlFor={field('phone')}>
            <Input id={field('phone')} type="tel" inputMode="tel" autoComplete="off" value={values.phone} onChange={set('phone')} />
          </Field>
        </Column>
      </Row>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{pending ? t('Checking…') : t('Check again')}</Button>
        <Button variant="outlined" color="inherit" onClick={onCancel}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}
