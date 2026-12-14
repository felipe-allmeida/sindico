import type { ReactElement } from 'react'
import type { Member, Unit } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { UnitRow } from './UnitRow'

type UnitBlockCardProps = {
  block: string
  list: Unit[]
  names: Map<string, string>
  members: Member[]
  canWrite: boolean
}

export function UnitBlockCard({ block, list, names, members, canWrite }: UnitBlockCardProps): ReactElement {
  return (
    <Card title={block || undefined}>
      <List dividers>
        {list.map((unit) => (
          <UnitRow key={unit.id} unit={unit} names={names} members={members} canWrite={canWrite} />
        ))}
      </List>
    </Card>
  )
}
