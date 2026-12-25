import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Roster, RosterEntry } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { Confirm } from '../../design-system/confirm/Confirm'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Loading } from '../../design-system/loading/Loading'
import { RadioGroup } from '../../design-system/radio-group/RadioGroup'
import { Split } from '../../design-system/split/Split'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { partLabel } from '../../../lib/labels'
import { summarize, toEntry } from '../../../lib/roster'
import { listSx } from './import'
import { EditLine } from './EditLine'
import { Line } from './Line'

type Filter = 'all' | 'attention'

type PreviewProps = {
  roster: Roster
  checking: boolean
  saving: boolean
  error: string | null
  onChange: (lines: RosterEntry[]) => Promise<boolean>
  onSave: () => void
  onDiscard: () => void
}

export function Preview({ roster, checking, saving, error, onChange, onSave, onDiscard }: PreviewProps): ReactElement {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<number | null>(null)
  const { lines } = roster
  const summary = summarize(lines)
  const attention = summary.blocked + summary.doubts
  const shown = lines.map((line, index) => ({ line, index })).filter(({ line }) => filter === 'all' || line.problems.length > 0)
  const busy = checking || saving
  // A condo the building does not have yet is created only after the team says so, here, before saving.
  const newParts = roster.newParts ?? []
  const [agreed, setAgreed] = useState(false)

  async function replace(index: number, entry: RosterEntry | null) {
    const next = lines.map(toEntry)
    if (entry) next[index] = entry
    else next.splice(index, 1)
    if (await onChange(next)) setEditing(null)
  }

  return (
    <Split asideFirst aside={
      <Card title={t('What was understood')}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography sx={{ color: 'text.secondary' }}>
            {roster.source === 'Model'
              ? t('The file was read by the automatic reading, which can make mistakes. Compare the lines with the original.')
              : t('The file was read straight from the columns of the spreadsheet.')}
          </Typography>
          <Box component="ul" sx={listSx}>
            <li><Box component="b" sx={{ fontWeight: 600 }}>{t('{{count}} units', { count: summary.units })}</Box>: {t('{{fresh}} new, {{known}} already registered', { fresh: summary.newUnits, known: summary.units - summary.newUnits })}</li>
            <li><Box component="b" sx={{ fontWeight: 600 }}>{t('{{count}} people', { count: summary.people })}</Box>: {t('{{fresh}} new, {{known}} already registered', { fresh: summary.newPeople, known: summary.people - summary.newPeople })}</li>
            <li><Box component="b" sx={{ fontWeight: 600 }}>{t('{{count}} links between person and unit', { count: summary.links })}</Box>: {t('{{fresh}} new, {{known}} already registered', { fresh: summary.newLinks, known: summary.links - summary.newLinks })}</li>
            {summary.leftOut > 0 && <li>{t('{{count}} people stay out for lack of an e-mail.', { count: summary.leftOut })}</li>}
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {summary.blocked > 0 && <StatusTag tone="bad">{t('{{count}} lines to correct', { count: summary.blocked })}</StatusTag>}
            {summary.doubts > 0 && <StatusTag tone="wait">{t('{{count}} lines to look at', { count: summary.doubts })}</StatusTag>}
            {attention === 0 && <StatusTag tone="good">{t('No doubts')}</StatusTag>}
          </Box>
        </Box>
      </Card>
    }>
      <Card title={t('Lines')}>
        {attention > 0 && (
          <RadioGroup name="roster-filter" label={t('Lines to show')} row value={filter} onChange={(_, value) => setFilter(value as Filter)}
            options={[{ value: 'all', label: t('All ({{count}})', { count: lines.length }) }, { value: 'attention', label: t('To look at ({{count}})', { count: attention }) }]} />
        )}
        {shown.length === 0 && <EmptyState>{t('No line left to look at.')}</EmptyState>}
        <List dividers>
          {shown.map(({ line, index }) => (
            <ListItem key={index}><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {editing === index
                ? <EditLine line={line} index={index} pending={checking} onSave={(entry) => replace(index, entry)} onCancel={() => setEditing(null)} />
                : <Line line={line} busy={busy || editing !== null} onEdit={() => setEditing(index)} onRemove={() => replace(index, null)} />}
            </Box></ListItem>
          ))}
        </List>
      </Card>

      <Card>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {summary.blocked > 0 && <Typography variant="body2" sx={{ fontWeight: 600, color: 'error.main' }}>{t('Correct or remove the lines in red before saving.')}</Typography>}
          {newParts.length > 0 && (
            <Box>
              <Typography variant="body2">{t('This file names condos the building does not have yet: {{names}}. Check the names before creating them.', { names: newParts.map(partLabel).join(', ') })}</Typography>
              <Checkbox label={t('Create these condos', { count: newParts.length })} checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
            </Box>
          )}
          {error && <ErrorNote>{error}</ErrorNote>}
          {checking && <Loading label={t('Checking…')} />}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <Button variant="contained" onClick={onSave} disabled={busy || summary.blocked > 0 || lines.length === 0 || (newParts.length > 0 && !agreed)}>
              {saving ? t('Saving…') : t('Save {{count}} lines', { count: lines.length })}
            </Button>
            <Confirm as="link" label={t('Choose another file')} question={t('The corrections made here are lost.')} yes={t('Yes, discard')} onConfirm={onDiscard} />
          </Box>
        </Box>
      </Card>
    </Split>
  )
}
