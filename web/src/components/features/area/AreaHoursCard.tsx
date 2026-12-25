import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import type { AreaTabProps } from './AreaDataCard'

/** When the area is open, as the team would tell a resident. */
export function AreaHoursCard({ draft, onChange }: AreaTabProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Card>
      <Field label={t('Opening hours')} htmlFor="area-hours" hint={t('As you would tell a resident. Example: every day, from 6 am to 11 pm.')}>
        <Input id="area-hours" maxLength={200} value={draft.hours} onChange={(e) => onChange({ hours: e.target.value })} />
      </Field>
    </Card>
  )
}
