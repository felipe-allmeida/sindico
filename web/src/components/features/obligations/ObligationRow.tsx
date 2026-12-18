import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { FileLink } from '../files/FileLink'
import { Tag } from '../../design-system/tag/Tag'
import { ListItem } from '../../design-system/list-item/ListItem'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { fullDate } from '../../../lib/dates'
import { needsRenewal, obligationCategoryLabel, obligationLabel, obligationTone, recurrenceLabel, sourceLabel } from '../../../lib/labels'
import { DoneForm } from './DoneForm'
import { CancelForm } from './CancelForm'

type ObligationRowProps = {
  obligation: Obligation
  writes: boolean
}

export function ObligationRow({ obligation, writes }: ObligationRowProps): ReactElement {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'done' | 'cancel'>('none')
  const last = obligation.completions[0]

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{obligation.title}</Box>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
            {obligation.source && <Tag>{sourceLabel(obligation.source)}</Tag>}
            <Tag>{obligationCategoryLabel(obligation.category)}</Tag>
            <span>{recurrenceLabel(obligation.recurrenceMonths)}</span>
            {obligation.basis && <span>{obligation.basis}</span>}
          </Box>
        </Box>
        <StatusTag tone={obligationTone(obligation.state)}>
          {obligationLabel(obligation)}
        </StatusTag>
      </Box>

      {obligation.notes && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{obligation.notes}</Typography>}
      {obligation.cancelReason && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Cancelled: {{reason}}', { reason: obligation.cancelReason })}</Typography>}
      {last && (
        <Typography variant="body2" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, color: 'text.secondary' }}>
          <span>
            {last.onTime === null
              ? t('Last done on {{date}}.', { date: fullDate(last.doneOn) })
              : last.onTime
              ? t('Last done on {{date}}, on time.', { date: fullDate(last.doneOn) })
              : t('Last done on {{date}}, after the due date.', { date: fullDate(last.doneOn) })}
            {last.note && ` ${last.note}`}
          </span>
          {last.documentId && <FileLink path={`/building/documents/${last.documentId}/file`}>{t('See proof')}</FileLink>}
        </Typography>
      )}

      {writes && action === 'none' && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
          {needsRenewal(obligation) && <Link component="button" type="button" onClick={() => setAction('done')} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{obligation.recurrenceMonths > 0 ? t('Record the renewal') : t('Mark as done')}</Link>}
          <Link component="button" type="button" onClick={() => setAction('cancel')} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('It no longer applies')}</Link>
        </Box>
      )}
      {action === 'done' && <DoneForm obligation={obligation} onClose={() => setAction('none')} />}
      {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
    </Box></ListItem>
  )
}
