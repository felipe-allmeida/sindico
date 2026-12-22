import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useId, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Member, ResidentKind } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { DataTable } from '../../design-system/data-table/DataTable'
import { Icon } from '../../design-system/icon/Icon'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { kindLabel, roleLabel } from '../../../lib/labels'
import { phoneLabel } from '../../../lib/phone'
import { PhoneLine } from './PhoneLine'

/** A text kept on one line, cut with an ellipsis when it does not fit. */
const truncate = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const
const muted = { color: 'text.secondary' } as const

/** A unit a person is linked to, and how. */
export interface PersonUnit {
  label: string
  kind: ResidentKind
}

type PeopleCardProps = {
  members: Member[]
  label?: string
  canManage: boolean
  unitsOf: Map<string, PersonUnit[]>
  /** Whether the screen is wide: a table there, one line per person on a phone. */
  wide: boolean
  /** The person looking, who does not correct themselves here. */
  meId: string
  onEdit: (member: Member) => void
}

/**
 * How a person is tied to the building: their place in the team, or for a resident how they hold their units, such as
 * "Proprietário" or "Proprietário e Inquilino".
 */
export function bondOf(member: Member, units: readonly PersonUnit[], and: string): string {
  if (member.role !== 'Resident' || units.length === 0) return roleLabel(member.role)
  const kinds = [...new Set(units.map((u) => kindLabel(u.kind)))]
  return kinds.length === 1 ? kinds[0]! : `${kinds.slice(0, -1).join(', ')} ${and} ${kinds.at(-1)}`
}

/**
 * The people of a page of the list, one line each: name, units, bond and phone. Opening a person shows the e-mail they
 * sign in with and, for who manages people, the way to change the phone and to correct the person.
 */
export function PeopleCard({ members, label, canManage, unitsOf, wide, meId, onEdit }: PeopleCardProps): ReactElement {
  const { t } = useTranslation()
  const id = useId()
  const [open, setOpen] = useState<string | null>(null)
  const panel = (m: Member) => `${id}-${m.userId}`
  const units = (m: Member) => (unitsOf.get(m.userId) ?? []).map((u) => u.label).join(', ')
  const bond = (m: Member) => bondOf(m, unitsOf.get(m.userId) ?? [], t('and'))
  const phone = (m: Member) => m.phone ? phoneLabel(m.phone) : <Box component="span" sx={muted}>{t('No phone')}</Box>

  const opener = (m: Member, children: ReactElement) => (
    <ButtonBase type="button" aria-expanded={open === m.userId} aria-controls={panel(m)} onClick={() => setOpen(open === m.userId ? null : m.userId)}
      sx={{ width: wide ? 'auto' : '100%', maxWidth: '100%', minWidth: 0, display: 'flex', alignItems: 'center', gap: 1, textAlign: 'left', borderRadius: 1, '&:hover': { color: 'primary.main' } }}>
      <Box component="span" sx={{ minWidth: 0, flex: wide ? '0 1 auto' : 1 }}>{children}</Box>
      <Box component="span" sx={{ display: 'inline-flex', color: 'text.secondary', transition: 'transform .15s', transform: open === m.userId ? 'rotate(90deg)' : 'none' }}>
        <Icon name="Chevron" size={18} />
      </Box>
    </ButtonBase>
  )

  const details = (m: Member) => open !== m.userId ? null : (
    <Box id={panel(m)} role="region" aria-label={m.name}
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, borderRadius: 1.5, bgcolor: 'background.raised', p: 1.5 }}>
      <Typography variant="body2"><Box component="span" sx={muted}>{t('E-mail')}: </Box>{m.email}</Typography>
      <PhoneLine member={m} canManage={canManage} />
      {canManage && m.userId !== meId && (
        <Box>
          <Button variant="outlined" color="inherit" size="small" onClick={() => onEdit(m)}
            aria-label={t('Correct {{name}}', { name: m.name })}>{t('Correct')}</Button>
        </Box>
      )}
    </Box>
  )

  if (wide) {
    return (
      <DataTable caption={label ?? t('People')} rows={members} getRowId={(m) => m.userId} details={details} columns={[
        { id: 'name', header: t('Name'), rowHeader: true, renderCell: (m) => opener(m, <Box component="b" sx={{ display: 'block', fontWeight: 600, ...truncate }}>{m.name}</Box>) },
        { id: 'unit', header: t('Unit'), renderCell: units },
        { id: 'bond', header: t('Bond'), renderCell: bond },
        { id: 'phone', header: t('Phone'), renderCell: phone },
      ]} />
    )
  }

  return (
    <List dividers aria-label={label ?? t('People')}>
      {members.map((m) => (
        <ListItem key={m.userId}>
          {opener(m, (
            <>
              <Box component="b" sx={{ display: 'block', fontWeight: 600, ...truncate }}>{m.name}</Box>
              <Box component="span" sx={{ display: 'block', typography: 'caption', ...muted, ...truncate }}>
                {[units(m), bond(m), m.phone ? phoneLabel(m.phone) : null].filter(Boolean).join(' · ')}
              </Box>
            </>
          ))}
          {details(m) && <Box sx={{ mt: 1 }}>{details(m)}</Box>}
        </ListItem>
      ))}
    </List>
  )
}
