import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Member, ResidentKind } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { DataTable } from '../../design-system/data-table/DataTable'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { MoreMenu } from '../../design-system/more-menu/MoreMenu'
import { Tag } from '../../design-system/tag/Tag'
import { kindLabel, roleLabel } from '../../../lib/labels'
import { AccessLink } from './AccessLink'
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

/** The access link of one person, opened from the menu of their line, with the way to close it. */
function LinkPanel({ member, onClose }: { member: Member; onClose: () => void }): ReactElement {
  const { t } = useTranslation()
  const title = t('Access link of {{name}}', { name: member.name })
  return (
    <Box component="section" aria-label={title} sx={{ mt: 1, pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
      <AccessLink member={member} />
      <Box><Button variant="outlined" color="inherit" onClick={onClose}>{t('Close')}</Button></Box>
    </Box>
  )
}

/**
 * The people of a page of the list: name and e-mail, units, role and phone. Who manages people has a menu on each
 * line with the access link of the person.
 */
export function PeopleCard({ members, canManage, unitsOf, wide }: PeopleCardProps): ReactElement {
  const { t } = useTranslation()
  const [linking, setLinking] = useState<string | null>(null)
  const linked = members.find((m) => m.userId === linking)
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
  const menu = (m: Member) => (
    <MoreMenu label={t('More actions for {{name}}', { name: m.name })} items={[{ label: t('Access link'), onClick: () => setLinking(m.userId) }]} />
  )
  const panel = (m: Member) => <LinkPanel key={m.userId} member={m} onClose={() => setLinking(null)} />

  if (wide) {
    return (
      <>
        <DataTable caption={t('People')} rows={members} getRowId={(m) => m.userId} columns={[
          { id: 'name', header: t('Name'), rowHeader: true, renderCell: name },
          { id: 'unit', header: t('Unit'), renderCell: units },
          { id: 'role', header: t('Role'), renderCell: (m) => roleLabel(m.role) },
          { id: 'phone', header: t('Phone'), renderCell: (m) => <PhoneLine member={m} canManage={canManage} /> },
          ...(canManage ? [{ id: 'actions', header: t('Actions'), align: 'right' as const, renderCell: menu }] : []),
        ]} />
        {/* A table has no room under a line, so the link opens under the table. */}
        {canManage && linked && panel(linked)}
      </>
    )
  }

  return (
    <List dividers aria-label={t('People')}>
      {members.map((m) => (
        <ListItem key={m.userId}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
              {name(m)}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flex: 'none' }}>
                <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{roleLabel(m.role)}</Typography>
                {canManage && <Box sx={{ my: -0.5 }}>{menu(m)}</Box>}
              </Box>
            </Box>
            {units(m)}
            <PhoneLine member={m} canManage={canManage} />
            {canManage && linked === m && panel(m)}
          </Box>
        </ListItem>
      ))}
    </List>
  )
}
