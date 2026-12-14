import type { ReactElement } from 'react'
import type { Entry } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { EntryRow } from './EntryRow'

type EntriesCardProps = {
  entries: Entry[]
  writes: boolean
  accounts: string[]
}

export function EntriesCard({ entries, writes, accounts }: EntriesCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {entries.map((entry) => <EntryRow key={entry.id} entry={entry} writes={writes} parts={accounts.length > 0} />)}
      </List>
    </Card>
  )
}
