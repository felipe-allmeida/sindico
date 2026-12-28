import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Select } from '../../design-system/select/Select'
import { partLabel } from '../../../lib/labels'

type CondoFieldProps = {
  parts: readonly string[]
  value: string
  onChange: (part: string) => void
}

/**
 * The condo new units go to, chosen among the ones of the building.
 * @remarks Drawn only for a building with more than one. It never creates a condo, and the general account is not a
 * choice, because it belongs to everyone.
 */
export function CondoField({ parts, value, onChange }: CondoFieldProps): ReactElement | null {
  const { t } = useTranslation()
  if (parts.length < 2) return null
  return (
    <Select id="condo" label={t('Condo')} value={value} onChange={onChange}
      helperText={t('Who is of a unit sees the accounts of its condo and the general account.')}
      options={parts.map((part) => ({ value: part, label: partLabel(part) }))} />
  )
}
