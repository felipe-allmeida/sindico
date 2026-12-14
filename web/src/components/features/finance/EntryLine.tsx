import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import type { Entry } from '../../../api/types'
import { shortDate } from '../../../lib/dates'
import { accountLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { Tag } from '../../design-system/tag/Tag'

export type EntryLineProps = {
  entry: Pick<Entry, 'date' | 'description' | 'supplier' | 'account' | 'kind' | 'amountCents'>
  /** Whether the building has parts, so the account of the entry is worth showing. */
  parts?: boolean
}

/** An entry in one or two lines: the day, what it is, who was paid, and the amount. */
export function EntryLine({ entry, parts }: EntryLineProps): ReactElement {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.5 }}>
      <Typography component="span" variant="body2" sx={{ width: 48, flex: 'none', color: 'text.secondary' }}>{shortDate(entry.date)}</Typography>
      <Box component="span" sx={{ minWidth: 0, flex: '1 1 160px' }}>
        <Box component="b" sx={{ display: 'block', overflowWrap: 'anywhere', fontWeight: 600 }}>{entry.description}</Box>
        <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
          {parts && <Tag>{accountLabel(entry.account)}</Tag>}
          {entry.supplier && <span>{entry.supplier}</span>}
        </Box>
      </Box>
      <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{entry.kind === 'Expense' ? '− ' : '+ '}{formatCents(entry.amountCents)}</Box>
    </Box>
  )
}
