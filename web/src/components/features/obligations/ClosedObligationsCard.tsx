import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ObligationRow } from './ObligationRow'

type ClosedObligationsCardProps = {
  closed: Obligation[]
}

export function ClosedObligationsCard({ closed }: ClosedObligationsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Closed')}>
      <List dividers>
        {closed.map((o) => <ObligationRow key={o.id} obligation={o} writes={false} />)}
      </List>
    </Card>
  )
}
