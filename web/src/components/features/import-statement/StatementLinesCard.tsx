import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { ImportLine } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { Line } from './Line'

type StatementLinesCardProps = {
  lines: ImportLine[]
}

export function StatementLinesCard({ lines }: StatementLinesCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Entries of the file')}>
      <List dividers>{lines.map((line) => <Line key={line.number} line={line} />)}</List>
    </Card>
  )
}
