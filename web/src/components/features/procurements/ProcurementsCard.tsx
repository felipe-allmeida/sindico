import type { ReactElement } from 'react'
import type { Procurement } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ProcurementRow } from './ProcurementRow'

type ProcurementsCardProps = {
  procurements: Procurement[]
}

export function ProcurementsCard({ procurements }: ProcurementsCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {procurements.map((p) => <ProcurementRow key={p.id} procurement={p} />)}
      </List>
    </Card>
  )
}
