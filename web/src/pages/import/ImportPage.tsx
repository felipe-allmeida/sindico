import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useCheckRoster, useReadRoster, useSaveRoster } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type ResidentKind, type Roster, type RosterEntry, type RosterLine, type RosterOutcome } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { FileField, acceptedRosters } from '../../components/features/files/FileField'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Loading } from '../../components/design-system/loading/Loading'
import { RadioGroup } from '../../components/design-system/radio-group/RadioGroup'
import { Select } from '../../components/design-system/select/Select'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { kindLabel, kinds, unitLabel } from '../../lib/labels'
import { blocks, corrected, lineStatus, lineTone, problemLabel, rosterTemplate, summarize, toEntry } from '../../lib/roster'

/** The screen read from top to bottom, no wider than a line is comfortable to read. */
const readingSx = { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 2.5 } as const

/** Short lines one under the other, without bullets. */
const listSx = { m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 0.5 } as const

/** A small action under a line of the file, underlined like a link. */
const lineActionSx = { typography: 'body2', textUnderlineOffset: 4, '&:disabled': { opacity: 0.6 } } as const

/**
 * Brings the units and the people of a building from a spreadsheet or a PDF: the file is read, the team looks at
 * what was understood, corrects what is wrong, and only then the list is saved.
 */
export function ImportPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const read = useReadRoster()
  const check = useCheckRoster()
  const save = useSaveRoster()
  const [roster, setRoster] = useState<Roster | null>(null)
  const [outcome, setOutcome] = useState<RosterOutcome | null>(null)

  if (!me.can(Permission.UnitsWrite) || !me.can(Permission.MembersManage)) {
    return (
      <Box sx={readingSx}>
        <DetailHeader back="/units" backLabel={t('Units')} title={t('Import units and people')} />
        <EmptyState>{t('Only the management team imports units and people.')}</EmptyState>
      </Box>
    )
  }

  /** Sends the lines to be checked again and shows the answer; on failure the list stays as it was. */
  async function recheck(lines: RosterEntry[]) {
    const checked = await check.mutateAsync(lines).catch(() => null)
    if (checked && roster) setRoster({ source: roster.source, lines: checked.lines })
    return checked !== null
  }

  function startOver() {
    setRoster(null)
    setOutcome(null)
    for (const call of [read, check, save]) call.reset()
  }

  return (
    <Box sx={readingSx}>
      <DetailHeader back="/units" backLabel={t('Units')} title={t('Import units and people')}>
        <Typography sx={{ color: 'text.secondary' }}>{t('Send the list of the building. You check what was understood before anything is saved.')}</Typography>
      </DetailHeader>

      {outcome && <Saved outcome={outcome} onAgain={startOver} />}

      {!outcome && !roster && (
        <ChooseFile pending={read.isPending} error={read.isError ? errorMessage(read.error) : null}
          onRead={async (file, part) => {
            const result = await read.mutateAsync({ file, part }).catch(() => null)
            if (result) setRoster(result)
          }} />
      )}

      {!outcome && roster && (
        <Preview roster={roster} checking={check.isPending} saving={save.isPending}
          error={check.isError ? errorMessage(check.error) : save.isError ? errorMessage(save.error) : null}
          onChange={recheck} onDiscard={startOver}
          onSave={async () => {
            const result = await save.mutateAsync(roster.lines.map(toEntry)).catch(() => null)
            if (result) setOutcome(result)
          }} />
      )}
    </Box>
  )
}

function ChooseFile({ pending, error, onRead }: { pending: boolean; error: string | null; onRead: (file: File, part: string) => void }) {
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [part, setPart] = useState('')
  const [missing, setMissing] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) return setMissing(true)
    onRead(file, part.trim())
  }

  return (
    <Card title={t('The file')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Spreadsheet or PDF')} htmlFor="roster-file" error={missing ? t('Choose the file to import.') : undefined}
          hint={t('Excel (.xlsx), CSV or PDF, up to 10 MB. One line per unit, with the name, the e-mail, the phone and the role of the person when there is one.')}>
          <FileField id="roster-file" accept={acceptedRosters} onChange={(chosen) => { setFile(chosen); setMissing(false) }} />
        </Field>
        <Field label={t('Part of the building (optional)')} htmlFor="roster-part"
          hint={t('For the lines that do not say the part: Residencial, Comercial, Estacionamento. Leave empty in a single condo.')}>
          <Input id="roster-part" sx={{ maxWidth: { sm: 280 } }} maxLength={20} value={part} onChange={(e) => setPart(e.target.value)} />
        </Field>
        {pending && <Loading label={t('Reading the file… A PDF or a spreadsheet out of the usual can take a minute or two.')} />}
        {error && <ErrorNote>{error}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{pending ? t('Reading…') : t('Read the file')}</Button>
          <Button variant="outlined" color="inherit" onClick={() => saveText(rosterTemplate(), t('units-and-people-template.csv'))}>{t('Download the template')}</Button>
        </Box>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('No list yet? Download the template, fill one line per unit in Excel and send it here. A list in this format is read without mistakes.')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The file is not kept. People enter as residents and are known by the e-mail, so importing the same list again duplicates nobody.')}</Typography>
      </Box>
    </Card>
  )
}

/** Hands a text to the browser as a file to keep. */
function saveText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  URL.revokeObjectURL(url)
}

type Filter = 'all' | 'attention'

function Preview({ roster, checking, saving, error, onChange, onSave, onDiscard }: {
  roster: Roster
  checking: boolean
  saving: boolean
  error: string | null
  onChange: (lines: RosterEntry[]) => Promise<boolean>
  onSave: () => void
  onDiscard: () => void
}) {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<number | null>(null)
  const { lines } = roster
  const summary = summarize(lines)
  const attention = summary.blocked + summary.doubts
  const shown = lines.map((line, index) => ({ line, index })).filter(({ line }) => filter === 'all' || line.problems.length > 0)
  const busy = checking || saving

  async function replace(index: number, entry: RosterEntry | null) {
    const next = lines.map(toEntry)
    if (entry) next[index] = entry
    else next.splice(index, 1)
    if (await onChange(next)) setEditing(null)
  }

  return (
    <>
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

      <Card title={t('Lines')} action={attention > 0 ? (
        <RadioGroup name="roster-filter" label={t('Lines to show')} row value={filter} onChange={(_, value) => setFilter(value as Filter)}
          options={[{ value: 'all', label: t('All ({{count}})', { count: lines.length }) }, { value: 'attention', label: t('To look at ({{count}})', { count: attention }) }]} />
      ) : undefined}>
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
          {error && <ErrorNote>{error}</ErrorNote>}
          {checking && <Loading label={t('Checking…')} />}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <Button variant="contained" onClick={onSave} disabled={busy || summary.blocked > 0 || lines.length === 0}>
              {saving ? t('Saving…') : t('Save {{count}} lines', { count: lines.length })}
            </Button>
            <Confirm as="link" label={t('Choose another file')} question={t('The corrections made here are lost.')} yes={t('Yes, discard')} onConfirm={onDiscard} />
          </Box>
        </Box>
      </Card>
    </>
  )
}

function Line({ line, busy, onEdit, onRemove }: { line: RosterLine; busy: boolean; onEdit: () => void; onRemove: () => void }) {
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

function EditLine({ line, index, pending, onSave, onCancel }: { line: RosterLine; index: number; pending: boolean; onSave: (entry: RosterEntry) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [values, setValues] = useState(() => toEntry(line))
  const field = (name: string) => `roster-${index}-${name}`
  const set = (name: keyof RosterEntry) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues({ ...values, [name]: event.target.value })

  return (
    <Box component="form" noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, borderRadius: 1.5, bgcolor: 'background.default', p: 1.5 }} onSubmit={(event) => { event.preventDefault(); onSave(corrected(values)) }}>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' } }}>
        <Field label={t('Unit number')} htmlFor={field('number')}>
          <Input id={field('number')} autoFocus maxLength={20} value={values.number} onChange={set('number')} />
        </Field>
        <Field label={t('Block (optional)')} htmlFor={field('block')}>
          <Input id={field('block')} maxLength={20} value={values.block} onChange={set('block')} />
        </Field>
        <Field label={t('Part of the building (optional)')} htmlFor={field('part')}>
          <Input id={field('part')} maxLength={20} value={values.part} onChange={set('part')} />
        </Field>
      </Box>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
        <Field label={t('Name')} htmlFor={field('name')}>
          <Input id={field('name')} autoComplete="off" value={values.name} onChange={set('name')} />
        </Field>
        <Select id={field('kind')} label={t('Relation to the unit')} value={values.kind} onChange={(kind) => setValues({ ...values, kind: kind as ResidentKind | '' })}
          options={[{ value: '', label: t('Not said (enters as owner)') }, ...kinds.map((kind) => ({ value: kind, label: kindLabel(kind) }))]} />
        <Field label={t('E-mail')} htmlFor={field('email')}>
          <Input id={field('email')} type="email" inputMode="email" autoComplete="off" value={values.email} onChange={set('email')} />
        </Field>
        <Field label={t('Phone with WhatsApp (optional)')} htmlFor={field('phone')}>
          <Input id={field('phone')} type="tel" inputMode="tel" autoComplete="off" value={values.phone} onChange={set('phone')} />
        </Field>
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{pending ? t('Checking…') : t('Check again')}</Button>
        <Button variant="outlined" color="inherit" onClick={onCancel}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}

function Saved({ outcome, onAgain }: { outcome: RosterOutcome; onAgain: () => void }) {
  const { t } = useTranslation()
  const nothing = outcome.unitsCreated + outcome.peopleAdded + outcome.linksCreated === 0

  return (
    <Card title={nothing ? t('Nothing new in this list') : t('List saved')}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box component="ul" role="status" sx={listSx}>
          <li><Box component="b" sx={{ fontWeight: 600, color: 'success.main' }}>{t('{{count}} units created.', { count: outcome.unitsCreated })}</Box> {outcome.unitsExisting > 0 && t('{{count}} already existed.', { count: outcome.unitsExisting })}</li>
          <li><Box component="b" sx={{ fontWeight: 600, color: 'success.main' }}>{t('{{count}} people registered.', { count: outcome.peopleAdded })}</Box> {outcome.peopleKnown > 0 && t('{{count}} were already in the building.', { count: outcome.peopleKnown })}</li>
          <li><Box component="b" sx={{ fontWeight: 600, color: 'success.main' }}>{t('{{count}} links created between person and unit.', { count: outcome.linksCreated })}</Box> {outcome.linksExisting > 0 && t('{{count}} already existed.', { count: outcome.linksExisting })}</li>
          {outcome.peopleLeftOut > 0 && <Box component="li" sx={{ color: 'warning.dark' }}>{t('{{count}} people stayed out for lack of an e-mail. Register them on the People screen when you have it.', { count: outcome.peopleLeftOut })}</Box>}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" to="/units">{t('See the units')}</Button>
          <Button variant="outlined" color="inherit" to="/people">{t('See the people')}</Button>
          <Button variant="outlined" color="inherit" onClick={onAgain}>{t('Import another file')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
