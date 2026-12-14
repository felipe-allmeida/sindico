import type { ReactElement } from 'react'
import type { Procurement } from '../../../api/types'
import { quotesLabel } from '../../../lib/labels'
import { StatusTag } from '../../design-system/status-tag/StatusTag'

/** How many quotes a hiring has against the three it should have, always in words and never by color alone. */
export type QuotesBadgeProps = { procurement: Procurement }

export function QuotesBadge({ procurement }: QuotesBadgeProps): ReactElement {
  const enough = procurement.quotes.length >= procurement.requiredQuotes
  const tone = enough ? 'good' : procurement.status === 'Decided' ? 'bad' : 'wait'
  return <StatusTag tone={tone}>{quotesLabel(procurement)}</StatusTag>
}
