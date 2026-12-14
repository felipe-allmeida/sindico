import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../../api/queries'
import { unitLabel } from '../../../lib/labels'

type OpenerProps = {
  userId: string
}

/** Who opened the request, by name and unit, as the team sees it. */
export function Opener({ userId }: OpenerProps): ReactElement {
  const { t } = useTranslation()
  const members = useMembers()
  const units = useUnits()
  const name = members.data?.find((m) => m.userId === userId)?.name ?? t('Person of the building')
  const homes = (units.data ?? []).filter((u) => u.residents.some((r) => r.userId === userId)).map(unitLabel)
  return <>{name}{homes.length > 0 && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{homes.join(', ')}</Typography>}</>
}
