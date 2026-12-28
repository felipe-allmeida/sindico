import type { ReactElement } from 'react'
import Stack from '@mui/material/Stack'
import { useTranslation } from 'react-i18next'
import type { AreaDraft } from '../../../lib/areas'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Textarea } from '../../design-system/textarea/Textarea'

export type AreaTabProps = {
  draft: AreaDraft
  onChange: (change: Partial<AreaDraft>) => void
}

type AreaDataCardProps = AreaTabProps & {
  /** Whether the person tried to save without a name. */
  missing: boolean
}

/** What an area is: its name, how many people fit and the rules of use. Only the name is asked for. */
export function AreaDataCard({ draft, onChange, missing }: AreaDataCardProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Card>
      <Stack sx={{ gap: 2 }}>
        <Row spacing={2}>
          <Column sm={6}>
            <Field label={t('Name')} htmlFor="area-name" error={missing ? t('Enter the name of the area.') : undefined}>
              <Input id="area-name" maxLength={80} aria-invalid={missing} value={draft.name} onChange={(e) => onChange({ name: e.target.value })} />
            </Field>
          </Column>
          <Column sm={6}>
            <Field label={t('How many people fit (optional)')} htmlFor="area-capacity">
              <Input id="area-capacity" inputMode="numeric" maxLength={5} value={draft.capacity} onChange={(e) => onChange({ capacity: e.target.value.replace(/\D/g, '') })} />
            </Field>
          </Column>
        </Row>
        <Field label={t('Rules of use (optional)')} htmlFor="area-rules">
          <Textarea id="area-rules" rows={4} maxLength={2000} value={draft.rules} onChange={(e) => onChange({ rules: e.target.value })} />
        </Field>
      </Stack>
    </Card>
  )
}
