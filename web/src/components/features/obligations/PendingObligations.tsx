import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Tag } from '../../design-system/tag/Tag'
import { obligationCategoryLabel, recurrenceLabel, sourceLabel } from '../../../lib/labels'
import { CancelForm } from './CancelForm'
import { DoneForm } from './DoneForm'
import { DueDateForm } from './DueDateForm'

type PendingObligationsProps = {
  obligations: Obligation[]
  writes: boolean
}

/** The deadlines of the catalog still to be dated: the team says when each was last done, that it never was, or that it does not apply. */
export function PendingObligations({ obligations, writes }: PendingObligationsProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Card title={t('To be dated ({{count}})', { count: obligations.length })} highlight={writes}>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
        {t('Each one gets its due date from the last time it was done. Until then, it gives no warning.')}
      </Typography>
      <List dividers aria-label={t('Deadlines to be dated')}>
        {obligations.map((o) => <PendingRow key={o.id} obligation={o} writes={writes} />)}
      </List>
    </Card>
  )
}

function PendingRow({ obligation, writes }: { obligation: Obligation; writes: boolean }): ReactElement {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'last' | 'never' | 'cancel'>('none')

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box component="b" sx={{ fontWeight: 600 }}>{obligation.title}</Box>
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
        {obligation.source && <Tag>{sourceLabel(obligation.source)}</Tag>}
        <Tag>{obligationCategoryLabel(obligation.category)}</Tag>
        <span>{recurrenceLabel(obligation.recurrenceMonths)}</span>
        {obligation.basis && <span>{obligation.basis}</span>}
      </Box>
      {writes && action === 'none' && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
          <Link component="button" type="button" onClick={() => setAction('last')} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('Say when it was last done')}</Link>
          <Link component="button" type="button" onClick={() => setAction('never')} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('It was never done')}</Link>
          <Link component="button" type="button" onClick={() => setAction('cancel')} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('It no longer applies')}</Link>
        </Box>
      )}
      {action === 'last' && <DoneForm obligation={obligation} last onClose={() => setAction('none')} />}
      {action === 'never' && <DueDateForm obligation={obligation} onClose={() => setAction('none')} />}
      {action === 'cancel' && <CancelForm obligation={obligation} onClose={() => setAction('none')} />}
    </Box></ListItem>
  )
}
