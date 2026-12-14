import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Finding } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { List } from '../../design-system/list/List'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FindingItem } from './FindingItem'

type FindingsProps = {
  month: string
  findings: Finding[]
  parts: boolean
}

export function Findings({ month, findings, parts }: FindingsProps): ReactElement {
  const { t } = useTranslation()
  const open = findings.filter((finding) => finding.verdict === null).length
  return (
    <Card title={t('To check')}
      action={findings.length > 0 ? <StatusTag tone={open > 0 ? 'wait' : 'good'}>{open > 0 ? t('{{count}} to check', { count: open }) : t('All checked')}</StatusTag> : undefined}>
      {findings.length === 0
        ? <EmptyState>{t('Nothing departs from the usual in this month: no payment in double, no expense far above the average, no part inside a maintenance bill and none outside its month.')}</EmptyState>
        : <List dividers>{findings.map((finding) => <FindingItem key={finding.key} month={month} finding={finding} parts={parts} />)}</List>}
    </Card>
  )
}
