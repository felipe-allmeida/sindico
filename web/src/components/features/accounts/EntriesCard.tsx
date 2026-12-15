import type { ReactElement } from 'react'
import type { Entry } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { EntryRow } from './EntryRow'

type EntriesCardProps = {
  entries: Entry[]
  writes: boolean
  accounts: string[]
  /** The entries something departs from the usual in, still to check. */
  toCheck: ReadonlySet<string>
}

export function EntriesCard({ entries, writes, accounts, toCheck }: EntriesCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {entries.map((entry) => <EntryRow key={entry.id} entry={entry} writes={writes} parts={accounts.length > 0} checking={toCheck.has(entry.id)} />)}
      </List>
    </Card>
  )
}
