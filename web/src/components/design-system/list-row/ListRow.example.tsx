import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Card } from '../card/Card'
import { ListGroup } from '../list-group/ListGroup'
import { List } from '../list/List'
import { ListRow } from './ListRow'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="ListRow, ListGroup" use={t('ListRow is a line of a list that opens something: another screen or, right below it, what it holds. It takes an icon or a date at the start, a part of the detail in red, for what is urgent or overdue, and a few words at the end of the detail, such as when it happened. Beside the item it opens, the row of that item stays lit. ListGroup puts rows under a thin band with a name and a count.')}>
      <Card title={t('To resolve')}>
        <List dividers aria-label={t('To resolve')}>
          <ListRow to="/tickets" start="MailOpen" title={t('Leak in the garage, space 12')} detail={t('Urgent request')} alert={t('answer by 13:41')} />
          <ListRow to="/accounts" start="Wallet" title={t('3 expenses without a receipt')} detail={t('In December')} />
          <ListRow to="/units" title={t('2 units without anyone')} detail={t('Nobody in these units can open a request yet.')} wrap />
          <ListRow to="/tickets" start="MailOpen" title={t('Inline on a wide screen: the detail keeps a column of its own and a long title is cut, whole in a balloon')} alert={t('answer by 13:41')} inline />
        </List>
      </Card>
      <Card title={t('Deadlines')}>
        <Stack spacing={1}>
          <ListGroup name={t('Late deadlines')} count={1}>
            <ListRow to="/commitments?tab=deadlines" start={{ day: '17', month: t('Dec') }} title={t('Refill of the fire extinguishers')} detail={t('Every year')} alert={t('overdue for 6 days')} />
          </ListGroup>
          <ListGroup name={t('Deadlines to do')} count={2}>
            <ListRow to="/commitments?tab=deadlines" start={{ day: '28', month: t('Dec') }} title={t('Maintenance of the lifts')} detail={t('Every month, in 5 days')} />
            <ListRow start={{ day: '8', month: t('Jan') }} title={t('Cleaning of the water tank')} detail={t('Opens right here')}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('What the row holds shows under it, in the list, and the arrow turns down.')}</Typography>
            </ListRow>
          </ListGroup>
        </Stack>
      </Card>
      <Card title={t('Beside the open item')}>
        <List dividers aria-label={t('Beside the open item')}>
          <ListRow to="/design" title={t('Water off on Thursday, 9 to 12')} detail={t('The pump of the water tank goes through maintenance on Thursday.')} meta="09:12" current />
          <ListRow to="/notices" title={t('Assembly in January')} detail={t('The ordinary assembly is on the 20th of January, at 19:30.')} meta="04/12" />
        </List>
      </Card>
      <Card title={t('Summary of the month')}>
        <List dividers aria-label={t('Summary of the month')}>
          <ListRow to="/accounts" overline={t('How is the cash?')} title={t('R$ 69,850, 14% more than on 30/11')} detail={t('R$ 48,200 came in and R$ 39,750 went out.')} wrap />
          <ListRow to="/tickets" overline={t('Does the team answer in time?')} title={t('Yes, every answer of December')} detail={t('The agreed time is 8 working hours.')} wrap />
        </List>
      </Card>
    </Piece>
  )
}
