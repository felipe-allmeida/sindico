import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { RadioGroup } from '../radio-group/RadioGroup'
import { Checkbox } from './Checkbox'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'forms', order: 60 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [period, setPeriod] = useState<'day' | 'shift'>('day')
  return (
    <Piece names="Checkbox, RadioGroup" use={t('Checkbox is a yes or no. RadioGroup is one choice among a few, all in sight; with many choices, use Select.')}>
      <Checkbox label={t('The management team confirms each booking.')} defaultChecked />
      <RadioGroup name="design-period" label={t('Length of a booking')} row value={period} onChange={(_, value) => setPeriod(value as 'day' | 'shift')}
        options={[{ value: 'day', label: t('Whole day') }, { value: 'shift', label: t('By shift') }]} />
    </Piece>
  )
}
