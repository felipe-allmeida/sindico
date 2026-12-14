import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Avatar } from '../../design-system/avatar/Avatar'
import { Card } from '../../design-system/card/Card'
import { Tag } from '../../design-system/tag/Tag'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { initials, roleLabel } from '../../../lib/labels'
import type { Member } from '../../../api/types'
import { PhoneLine } from './PhoneLine'

/** A text kept on one line, cut with an ellipsis when it does not fit. */
const truncate = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

type PeopleCardProps = {
  members: Member[]
  canManage: boolean
  unitsOf: Map<string, string[]>
}

export function PeopleCard({ members, canManage, unitsOf }: PeopleCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {members.map((m) => (
          <ListItem key={m.userId}><Box sx={{
            display: 'grid', alignItems: { xs: 'start', sm: 'center' }, columnGap: 1.5, rowGap: 1,
            gridTemplateColumns: { xs: 'auto minmax(0, 1fr)', sm: 'auto minmax(0, 1fr) minmax(0, 1fr)' },
          }}>
            <Avatar alt="">{initials(m.name)}</Avatar>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box component="b" sx={{ display: 'block', fontWeight: 600, ...truncate }}>{m.name}</Box>
              <Box component="span" sx={{ display: 'block', typography: 'caption', color: 'text.secondary', ...truncate }}>{m.email}</Box>
              <PhoneLine member={m} canManage={canManage} />
            </Box>
            <Box sx={{ gridColumnStart: { xs: 2, sm: 3 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5, justifyContent: { sm: 'flex-end' } }}>
              {(unitsOf.get(m.userId) ?? []).map((label) => (
                <Tag key={label}><Box component="span" sx={{ display: 'block', overflowWrap: 'anywhere', whiteSpace: 'normal' }}>{label}</Box></Tag>
              ))}
              <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{roleLabel(m.role)}</Typography>
            </Box>
          </Box></ListItem>
        ))}
      </List>
    </Card>
  )
}
