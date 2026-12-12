import type { ReactElement } from 'react'
import type { Entry } from '../../../api/types'
import { shortDate } from '../../../lib/dates'
import { accountLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { Tag } from '../../base/Tag'

export type EntryLineProps = {
  entry: Pick<Entry, 'date' | 'description' | 'supplier' | 'account' | 'kind' | 'amountCents'>
  /** Whether the building has parts, so the account of the entry is worth showing. */
  parts?: boolean
}

/** An entry in one or two lines: the day, what it is, who was paid, and the amount. */
export function EntryLine({ entry, parts }: EntryLineProps): ReactElement {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="w-12 flex-none text-small text-muted">{shortDate(entry.date)}</span>
      <span className="min-w-0 flex-1 basis-40">
        <b className="block break-words font-semibold">{entry.description}</b>
        <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
          {parts && <Tag>{accountLabel(entry.account)}</Tag>}
          {entry.supplier && <span>{entry.supplier}</span>}
        </span>
      </span>
      <span className="whitespace-nowrap font-semibold tabular-nums">{entry.kind === 'Expense' ? '− ' : '+ '}{formatCents(entry.amountCents)}</span>
    </div>
  )
}
