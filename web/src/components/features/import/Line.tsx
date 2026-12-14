import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { RosterLine } from '../../../api/types'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { kindLabel, unitLabel } from '../../../lib/labels'
import { blocks, lineStatus, lineTone, problemLabel } from '../../../lib/roster'
import { listSx } from './import'

/** A small action under a line of the file, underlined like a link. */
const lineActionSx = { typography: 'body2', textUnderlineOffset: 4, '&:disabled': { opacity: 0.6 } } as const

type LineProps = {
  line: RosterLine
  busy: boolean
  onEdit: () => void
  onRemove: () => void
}

export function Line({ line, busy, onEdit, onRemove }: LineProps): ReactElement {
  const { t } = useTranslation()
  const unit = line.number ? unitLabel(line) : t('No unit')
  const person = line.name || line.email
  const contact = [line.email !== person && line.email, line.phone].filter(Boolean).join(' · ')

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.5 }}>
        <Typography component="b" variant="title">{unit}</Typography>
        <StatusTag tone={lineTone(line)}>{lineStatus(line)}</StatusTag>
      </Box>
      {person
        ? <Typography sx={{ minWidth: 0, overflowWrap: 'anywhere' }}><Box component="b" sx={{ fontWeight: 600 }}>{person}</Box> <Box component="span" sx={{ color: 'text.secondary' }}>· {kindLabel(line.kind || 'Owner')}</Box></Typography>
        : <Typography sx={{ color: 'text.secondary' }}>{t('Nobody linked')}</Typography>}
      {contact && <Typography variant="caption" component="p" sx={{ minWidth: 0, overflowWrap: 'anywhere', color: 'text.secondary' }}>{contact}</Typography>}
      {line.problems.length > 0 && (
        <Box component="ul" sx={listSx}>
          {line.problems.map((problem) => (
            <Typography component="li" variant="body2" key={problem} sx={blocks(problem) ? { fontWeight: 600, color: 'error.main' } : { color: 'warning.dark' }}>{problemLabel(problem, line)}</Typography>
          ))}
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <Link component="button" type="button" disabled={busy} sx={lineActionSx} onClick={onEdit}
          aria-label={t('Correct the line of {{unit}}', { unit: [unit, person].filter(Boolean).join(', ') })}>{t('Correct')}</Link>
        <Link component="button" type="button" disabled={busy} sx={[lineActionSx, { color: 'text.secondary' }]} onClick={onRemove}
          aria-label={t('Remove the line of {{unit}} from the list', { unit: [unit, person].filter(Boolean).join(', ') })}>{t('Remove from the list')}</Link>
      </Box>
    </>
  )
}
