import type { Entry } from '../../../api/types'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { EntryLine } from '../finance/EntryLine'

type LargestExpensesCardProps = {
  expenses: Entry[]
  parts: boolean
}

export function LargestExpensesCard({ expenses, parts }: LargestExpensesCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Largest expenses')}>
      {expenses.length === 0
        ? <EmptyState>{t('No expenses in this month.')}</EmptyState>
        : <List dividers>{expenses.map((entry) => <ListItem key={entry.id}><EntryLine entry={entry} parts={parts} /></ListItem>)}</List>}
    </Card>
  )
}
