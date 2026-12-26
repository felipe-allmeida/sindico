import type { ReactElement } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import type { SummaryAnswer } from './summary'

type SummaryCardProps = {
  /** The month the answers are about, in words. */
  month: string
  answers: SummaryAnswer[]
}

/**
 * The month in a few questions already answered from the numbers of the system. On a wide screen they come three in a
 * row, each with a line of detail; on a phone, one under the other with the answer alone. The whole line opens the
 * screen of the subject.
 */
export function SummaryCard({ month, answers }: SummaryCardProps): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const title = t('Summary of {{month}}', { month })

  return (
    <Card title={title}>
      <List dividers columns={3} aria-label={title}>
        {answers.map((line) => <ListRow key={line.key} to={line.to} overline={line.question} title={line.answer} detail={wide ? line.detail : undefined} wrap />)}
      </List>
    </Card>
  )
}
