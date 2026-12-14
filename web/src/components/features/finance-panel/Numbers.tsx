import { Row } from '../../design-system/row/Row'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountPosition } from '../../../api/types'
import { formatCents } from '../../../lib/money'
import { Total } from '../finance/Total'

type NumbersProps = {
  position: AccountPosition
}

export function Numbers({ position }: NumbersProps): ReactElement {
  const { t } = useTranslation()
  const shown = (cents: number | null) => (cents === null ? '—' : formatCents(cents))
  const missing = (cents: number | null) => (cents === null ? t('Not informed in the statement') : undefined)
  return (
    <Row component="dl" spacing={1.5}>
      <Total sm={6} xl={3} label={t('Balance')} value={shown(position.balanceCents)} negative={(position.balanceCents ?? 0) < 0} note={missing(position.balanceCents)} />
      <Total sm={6} xl={3} label={t('Reserve fund')} value={shown(position.reserveFundCents)} note={missing(position.reserveFundCents)} />
      <Total sm={6} xl={3} label={t('Events fund')} value={shown(position.eventsFundCents)} note={missing(position.eventsFundCents)} />
      <Total sm={6} xl={3} label={t('Late fees owed')} value={shown(position.delinquencyCents)} note={missing(position.delinquencyCents) ?? t('As informed by the administrator')} />
    </Row>
  )
}
