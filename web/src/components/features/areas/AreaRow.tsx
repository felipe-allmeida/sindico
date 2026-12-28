import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import type { CommonArea } from '../../../api/types'
import { Icon } from '../../design-system/icon/Icon'
import { areaStatus, bookingSummary } from '../../../lib/areas'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { AreaCover } from './AreaCover'
import { muted } from './look'

type AreaRowProps = {
  area: CommonArea
}

/** One area as a row on a phone, for the team: a small cover, the name, how it is booked, and the arrow that opens its page. */
export function AreaRow({ area }: AreaRowProps): ReactElement {
  const status = areaStatus(area)
  return (
    <Box component={RouterLink} to={`/areas/${area.id}`} aria-label={area.name} sx={{
      display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 54, p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider',
      bgcolor: 'background.paper', color: 'text.primary', textDecoration: 'none',
    }}>
      <AreaCover area={area} still small />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="title" component="h2" sx={{ overflowWrap: 'anywhere' }}>{area.name}</Typography>
        <Typography variant="body2" sx={{ ...muted, overflowWrap: 'anywhere' }}>{bookingSummary(area)}</Typography>
        {status && <Box sx={{ mt: 0.5 }}><StatusTag tone={status.tone}>{status.text}</StatusTag></Box>}
      </Box>
      <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'text.secondary' }}><Icon name="Chevron" size={18} /></Box>
    </Box>
  )
}
