import type { ReactElement } from 'react'
import type { Obligation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ObligationRow } from './ObligationRow'

type OpenObligationsCardProps = {
  open: Obligation[]
  writes: boolean
}

export function OpenObligationsCard({ open, writes }: OpenObligationsCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {open.map((o) => <ObligationRow key={o.id} obligation={o} writes={writes} />)}
      </List>
    </Card>
  )
}
