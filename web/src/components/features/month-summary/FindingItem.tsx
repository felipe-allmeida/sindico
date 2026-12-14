import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useReviewFinding } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Finding, FindingVerdict } from '../../../api/types'
import { t } from '../../../i18n'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { ListItem } from '../../design-system/list-item/ListItem'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Tag } from '../../design-system/tag/Tag'
import { monthName } from '../../../lib/dates'
import { accountLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { EntryLine } from '../finance/EntryLine'

/** The name of a finding and why it is pointed out, in plain words. */
export function findingText(finding: Finding, month: string): { title: string; reason: string } {
  const amount = formatCents(finding.amountCents)
  switch (finding.kind) {
    case 'Duplicate':
      return { title: t('Payment in double'), reason: t('The same payment of about {{amount}} shows {{times}} times in this month. Check that only one of them was due.', { amount, times: finding.entries.length }) }
    case 'AboveAverage':
      return { title: t('Far above the usual'), reason: t('{{amount}} in this month, against an average of {{average}} in the months before.', { amount, average: formatCents(finding.referenceCents ?? 0) }) }
    case 'PartsInMaintenance':
      return { title: t('Part charged inside maintenance'), reason: t('The description mentions a part or material inside a maintenance bill. Check whether the contract already covers it.') }
    case 'OutOfCompetence':
      return {
        title: t('Outside its month'),
        reason: t('This expense is of {{competence}} and was recorded in {{month}}. An expense belongs to the month it refers to, even when the bill comes late.', {
          competence: finding.competenceMonth ? monthName(finding.competenceMonth) : '', month: monthName(month),
        }),
      }
  }
}

type FindingItemProps = {
  month: string
  finding: Finding
  parts: boolean
}

export function FindingItem({ month, finding, parts }: FindingItemProps): ReactElement {
  const { t } = useTranslation()
  const review = useReviewFinding(month)
  const [verdict, setVerdict] = useState<FindingVerdict | null>(null)
  const [note, setNote] = useState(finding.note)
  const { title, reason } = findingText(finding, month)
  const id = `note-${finding.key}`

  const save = async () => {
    const ok = await review.mutateAsync({ key: finding.key, verdict: verdict!, note }).then(() => true, () => false)
    if (ok) setVerdict(null)
  }

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        {finding.verdict === null && <StatusTag tone="wait">{t('To check')}</StatusTag>}
        {finding.verdict === 'Cleared' && <StatusTag tone="good">{t('Checked, it is right')}</StatusTag>}
        {finding.verdict === 'Problem' && <StatusTag tone="bad">{t('Problem')}</StatusTag>}
        <Box component="b" sx={{ fontWeight: 600 }}>{title}</Box>
        {parts && <Tag>{accountLabel(finding.account)}</Tag>}
      </Box>
      <Typography variant="body2">{reason}</Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderLeft: 2, borderColor: 'divider', pl: 1.5 }}>
        {finding.entries.map((entry) => <EntryLine key={entry.id} entry={entry} />)}
      </Box>
      {finding.verdict !== null && finding.note && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Note: {{note}}', { note: finding.note })}</Typography>}

      {verdict === null && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="outlined" color="inherit" onClick={() => setVerdict('Cleared')}>{t('It is right')}</Button>
          <Button variant="outlined" color="inherit" onClick={() => setVerdict('Problem')}>{t('It is a problem')}</Button>
        </Box>
      )}
      {verdict !== null && (
        <Box component="form" onSubmit={(event) => { event.preventDefault(); void save() }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
          <Field label={verdict === 'Cleared' ? t('Why it is right (optional)') : t('What the problem is (optional)')} htmlFor={id}
            hint={t('The note stays with this item for whoever looks at the month later.')}>
            <Input id={id} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          {review.isError && <ErrorNote>{errorMessage(review.error)}</ErrorNote>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={review.isPending}>{verdict === 'Cleared' ? t('Mark as right') : t('Mark as a problem')}</Button>
            <Button variant="outlined" color="inherit" onClick={() => setVerdict(null)}>{t('Cancel')}</Button>
          </Box>
        </Box>
      )}
    </Box></ListItem>
  )
}
