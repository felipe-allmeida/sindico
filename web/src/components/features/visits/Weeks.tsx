import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import type { Visits } from '../../../api/types'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { weekLabel, weekStateLabel, weekTone } from '../../../lib/labels'

type WeeksProps = {
  weeks: Visits['weeks']
}

export function Weeks({ weeks }: WeeksProps): ReactElement {
  return (
    <Box sx={{ mt: 1.5 }}>
      <List dividers>
        {weeks.map((week) => (
          <ListItem key={week.start}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
            <Box component="span" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{weekLabel(week)}</Box>
            <StatusTag tone={weekTone(week.state)}>
              {weekStateLabel(week.state)}
            </StatusTag>
          </Box></ListItem>
        ))}
      </List>
    </Box>
  )
}
