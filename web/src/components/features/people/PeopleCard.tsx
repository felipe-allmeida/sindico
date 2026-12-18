import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Member, ResidentKind } from '../../../api/types'
import { DataTable } from '../../design-system/data-table/DataTable'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Tag } from '../../design-system/tag/Tag'
import { kindLabel, roleLabel } from '../../../lib/labels'
import { PhoneLine } from './PhoneLine'

/** A text kept on one line, cut with an ellipsis when it does not fit. */
const truncate = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

/** A unit a person is linked to, and how. */
export interface PersonUnit {
  label: string
  kind: ResidentKind
}

type PeopleCardProps = {
  members: Member[]
  canManage: boolean
  unitsOf: Map<string, PersonUnit[]>
  /** Whether the screen is wide: a table there, one line per person on a phone. */
  wide: boolean
}

/** The people of a page of the list: name and e-mail, units, role and phone. */
export function PeopleCard({ members, canManage, unitsOf, wide }: PeopleCardProps): ReactElement {
  const { t } = useTranslation()
  const units = (m: Member) => (
    <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5 }}>
      {(unitsOf.get(m.userId) ?? []).map((u) => (
        <Box component="span" key={u.label} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Tag>{u.label}</Tag>
          <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{kindLabel(u.kind)}</Typography>
        </Box>
      ))}
    </Box>
  )
  const name = (m: Member) => (
    <Box sx={{ minWidth: 0 }}>
      <Box component="b" sx={{ display: 'block', fontWeight: 600, ...truncate }}>{m.name}</Box>
      <Box component="span" sx={{ display: 'block', typography: 'caption', color: 'text.secondary', ...truncate }}>{m.email}</Box>
    </Box>
  )

  if (wide) {
    return (
      <DataTable caption={t('People')} rows={members} getRowId={(m) => m.userId} columns={[
        { id: 'name', header: t('Name'), rowHeader: true, renderCell: name },
        { id: 'unit', header: t('Unit'), renderCell: units },
        { id: 'role', header: t('Role'), renderCell: (m) => roleLabel(m.role) },
        { id: 'phone', header: t('Phone'), renderCell: (m) => <PhoneLine member={m} canManage={canManage} /> },
      ]} />
    )
  }

  return (
    <List dividers aria-label={t('People')}>
      {members.map((m) => (
        <ListItem key={m.userId}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
              {name(m)}
              <Typography component="span" variant="body2" sx={{ color: 'text.secondary', flex: 'none' }}>{roleLabel(m.role)}</Typography>
            </Box>
            {units(m)}
            <PhoneLine member={m} canManage={canManage} />
          </Box>
        </ListItem>
      ))}
    </List>
  )
}
