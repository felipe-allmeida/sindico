import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Procurement } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { QuoteRow } from './QuoteRow'
import { Decision } from './Decision'

type ProcurementQuotesCardProps = {
  procurement: Procurement
  writes: boolean
  choosing: string | null
  setChoosing: (id: string | null) => void
}

export function ProcurementQuotesCard({ procurement, writes, choosing, setChoosing }: ProcurementQuotesCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Quotes')}>
      {procurement.quotes.length === 0 && <EmptyState>{t('No quotes yet.')}</EmptyState>}
      <List dividers>
        {procurement.quotes.map((quote, index) => (
          <QuoteRow key={quote.id} quote={quote} cheapest={index === 0 && procurement.quotes.length > 1}
            chosen={quote.id === procurement.chosenQuoteId} onChoose={writes && choosing !== quote.id ? () => setChoosing(quote.id) : undefined}>
            {writes && choosing === quote.id && <Decision procurement={procurement} quote={quote} onClose={() => setChoosing(null)} />}
          </QuoteRow>
        ))}
      </List>
    </Card>
  )
}
