import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useCheckRoster, useReadRoster, useSaveRoster } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type ResidentKind, type Roster, type RosterEntry, type RosterLine, type RosterOutcome } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileField, acceptedRosters } from '../../components/features/files/FileField'
import { Button, LinkButton } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { Confirm } from '../../components/composed/Confirm'
import { DetailHeader } from '../../components/composed/DetailHeader'
import { EmptyState } from '../../components/composed/EmptyState'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Input } from '../../components/base/Input'
import { List, ListItem } from '../../components/base/List'
import { Loading } from '../../components/base/Loading'
import { RadioGroup } from '../../components/base/RadioGroup'
import { Select } from '../../components/base/Select'
import { StatusTag } from '../../components/base/StatusTag'
import { kindLabel, kinds, unitLabel } from '../../lib/labels'
import { blocks, corrected, lineStatus, lineTone, problemLabel, rosterTemplate, summarize, toEntry } from '../../lib/roster'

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
      <div className="flex max-w-reading flex-col gap-5">
        <DetailHeader back="/units" backLabel={t('Units')} title={t('Import units and people')} />
        <EmptyState>{t('Only the management team imports units and people.')}</EmptyState>
      </div>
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
    <div className="flex max-w-reading flex-col gap-5">
      <DetailHeader back="/units" backLabel={t('Units')} title={t('Import units and people')}>
        <p className="text-muted">{t('Send the list of the building. You check what was understood before anything is saved.')}</p>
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
    </div>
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
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Spreadsheet or PDF')} htmlFor="roster-file" error={missing ? t('Choose the file to import.') : undefined}
          hint={t('Excel (.xlsx), CSV or PDF, up to 10 MB. One line per unit, with the name, the e-mail, the phone and the role of the person when there is one.')}>
          <FileField id="roster-file" accept={acceptedRosters} onChange={(chosen) => { setFile(chosen); setMissing(false) }} />
        </Field>
        <Field label={t('Part of the building (optional)')} htmlFor="roster-part"
          hint={t('For the lines that do not say the part: Residencial, Comercial, Estacionamento. Leave empty in a single condo.')}>
          <Input id="roster-part" className="sm:max-w-[280px]" maxLength={20} value={part} onChange={(e) => setPart(e.target.value)} />
        </Field>
        {pending && <Loading label={t('Reading the file… A PDF or a spreadsheet out of the usual can take a minute or two.')} />}
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>{pending ? t('Reading…') : t('Read the file')}</Button>
          <Button variant="ghost" onClick={() => saveText(rosterTemplate(), t('units-and-people-template.csv'))}>{t('Download the template')}</Button>
        </div>
        <p className="text-caption text-muted">{t('No list yet? Download the template, fill one line per unit in Excel and send it here. A list in this format is read without mistakes.')}</p>
        <p className="text-caption text-muted">{t('The file is not kept. People enter as residents and are known by the e-mail, so importing the same list again duplicates nobody.')}</p>
      </form>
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
        <div className="flex flex-col gap-3">
          <p className="text-muted">
            {roster.source === 'Model'
              ? t('The file was read by the automatic reading, which can make mistakes. Compare the lines with the original.')
              : t('The file was read straight from the columns of the spreadsheet.')}
          </p>
          <ul className="flex flex-col gap-1">
            <li><b className="font-semibold">{t('{{count}} units', { count: summary.units })}</b>: {t('{{fresh}} new, {{known}} already registered', { fresh: summary.newUnits, known: summary.units - summary.newUnits })}</li>
            <li><b className="font-semibold">{t('{{count}} people', { count: summary.people })}</b>: {t('{{fresh}} new, {{known}} already registered', { fresh: summary.newPeople, known: summary.people - summary.newPeople })}</li>
            <li><b className="font-semibold">{t('{{count}} links between person and unit', { count: summary.links })}</b>: {t('{{fresh}} new, {{known}} already registered', { fresh: summary.newLinks, known: summary.links - summary.newLinks })}</li>
            {summary.leftOut > 0 && <li>{t('{{count}} people stay out for lack of an e-mail.', { count: summary.leftOut })}</li>}
          </ul>
          <div className="flex flex-wrap gap-2">
            {summary.blocked > 0 && <StatusTag tone="bad">{t('{{count}} lines to correct', { count: summary.blocked })}</StatusTag>}
            {summary.doubts > 0 && <StatusTag tone="wait">{t('{{count}} lines to look at', { count: summary.doubts })}</StatusTag>}
            {attention === 0 && <StatusTag tone="good">{t('No doubts')}</StatusTag>}
          </div>
        </div>
      </Card>

      <Card title={t('Lines')} action={attention > 0 && (
        <RadioGroup name="roster-filter" value={filter} onChange={setFilter}
          options={[['all', t('All ({{count}})', { count: lines.length })], ['attention', t('To look at ({{count}})', { count: attention })]]} />
      )}>
        {shown.length === 0 && <EmptyState>{t('No line left to look at.')}</EmptyState>}
        <List>
          {shown.map(({ line, index }) => (
            <ListItem key={index} className="flex flex-col gap-2">
              {editing === index
                ? <EditLine line={line} index={index} pending={checking} onSave={(entry) => replace(index, entry)} onCancel={() => setEditing(null)} />
                : <Line line={line} busy={busy || editing !== null} onEdit={() => setEditing(index)} onRemove={() => replace(index, null)} />}
            </ListItem>
          ))}
        </List>
      </Card>

      <Card>
        <div className="flex flex-col gap-3">
          {summary.blocked > 0 && <p className="text-small font-semibold text-danger">{t('Correct or remove the lines in red before saving.')}</p>}
          {error && <ErrorNote>{error}</ErrorNote>}
          {checking && <Loading label={t('Checking…')} />}
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={onSave} disabled={busy || summary.blocked > 0 || lines.length === 0}>
              {saving ? t('Saving…') : t('Save {{count}} lines', { count: lines.length })}
            </Button>
            <Confirm as="link" label={t('Choose another file')} question={t('The corrections made here are lost.')} yes={t('Yes, discard')} onConfirm={onDiscard} />
          </div>
        </div>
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
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="font-display text-title">{unit}</b>
        <StatusTag tone={lineTone(line)}>{lineStatus(line)}</StatusTag>
      </div>
      {person
        ? <p className="min-w-0 break-words"><b className="font-semibold">{person}</b> <span className="text-muted">· {kindLabel(line.kind || 'Owner')}</span></p>
        : <p className="text-muted">{t('Nobody linked')}</p>}
      {contact && <p className="min-w-0 break-words text-caption text-muted">{contact}</p>}
      {line.problems.length > 0 && (
        <ul className="flex flex-col gap-1">
          {line.problems.map((problem) => (
            <li key={problem} className={blocks(problem) ? 'text-small font-semibold text-danger' : 'text-small text-flag'}>{problemLabel(problem, line)}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-4">
        <button type="button" disabled={busy} className="text-small underline underline-offset-4 disabled:opacity-60" onClick={onEdit}
          aria-label={t('Correct the line of {{unit}}', { unit: [unit, person].filter(Boolean).join(', ') })}>{t('Correct')}</button>
        <button type="button" disabled={busy} className="text-small text-muted underline underline-offset-4 disabled:opacity-60" onClick={onRemove}
          aria-label={t('Remove the line of {{unit}} from the list', { unit: [unit, person].filter(Boolean).join(', ') })}>{t('Remove from the list')}</button>
      </div>
    </>
  )
}

function EditLine({ line, index, pending, onSave, onCancel }: { line: RosterLine; index: number; pending: boolean; onSave: (entry: RosterEntry) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [values, setValues] = useState(() => toEntry(line))
  const field = (name: string) => `roster-${index}-${name}`
  const set = (name: keyof RosterEntry) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues({ ...values, [name]: event.target.value })

  return (
    <form noValidate className="flex flex-col gap-3 rounded-box bg-paper p-3" onSubmit={(event) => { event.preventDefault(); onSave(corrected(values)) }}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label={t('Unit number')} htmlFor={field('number')}>
          <Input id={field('number')} autoFocus maxLength={20} value={values.number} onChange={set('number')} />
        </Field>
        <Field label={t('Block (optional)')} htmlFor={field('block')}>
          <Input id={field('block')} maxLength={20} value={values.block} onChange={set('block')} />
        </Field>
        <Field label={t('Part of the building (optional)')} htmlFor={field('part')}>
          <Input id={field('part')} maxLength={20} value={values.part} onChange={set('part')} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Name')} htmlFor={field('name')}>
          <Input id={field('name')} autoComplete="off" value={values.name} onChange={set('name')} />
        </Field>
        <Field label={t('Relation to the unit')} htmlFor={field('kind')}>
          <Select id={field('kind')} value={values.kind} onChange={(event) => setValues({ ...values, kind: event.target.value as ResidentKind | '' })}>
            <option value="">{t('Not said (enters as owner)')}</option>
            {kinds.map((kind) => <option key={kind} value={kind}>{kindLabel(kind)}</option>)}
          </Select>
        </Field>
        <Field label={t('E-mail')} htmlFor={field('email')}>
          <Input id={field('email')} type="email" inputMode="email" autoComplete="off" value={values.email} onChange={set('email')} />
        </Field>
        <Field label={t('Phone with WhatsApp (optional)')} htmlFor={field('phone')}>
          <Input id={field('phone')} type="tel" inputMode="tel" autoComplete="off" value={values.phone} onChange={set('phone')} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? t('Checking…') : t('Check again')}</Button>
        <Button variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function Saved({ outcome, onAgain }: { outcome: RosterOutcome; onAgain: () => void }) {
  const { t } = useTranslation()
  const nothing = outcome.unitsCreated + outcome.peopleAdded + outcome.linksCreated === 0

  return (
    <Card title={nothing ? t('Nothing new in this list') : t('List saved')}>
      <div className="flex flex-col gap-3">
        <ul role="status" className="flex flex-col gap-1">
          <li><b className="font-semibold text-good">{t('{{count}} units created.', { count: outcome.unitsCreated })}</b> {outcome.unitsExisting > 0 && t('{{count}} already existed.', { count: outcome.unitsExisting })}</li>
          <li><b className="font-semibold text-good">{t('{{count}} people registered.', { count: outcome.peopleAdded })}</b> {outcome.peopleKnown > 0 && t('{{count}} were already in the building.', { count: outcome.peopleKnown })}</li>
          <li><b className="font-semibold text-good">{t('{{count}} links created between person and unit.', { count: outcome.linksCreated })}</b> {outcome.linksExisting > 0 && t('{{count}} already existed.', { count: outcome.linksExisting })}</li>
          {outcome.peopleLeftOut > 0 && <li className="text-flag">{t('{{count}} people stayed out for lack of an e-mail. Register them on the People screen when you have it.', { count: outcome.peopleLeftOut })}</li>}
        </ul>
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/units">{t('See the units')}</LinkButton>
          <LinkButton variant="ghost" to="/people">{t('See the people')}</LinkButton>
          <Button variant="ghost" onClick={onAgain}>{t('Import another file')}</Button>
        </div>
      </div>
    </Card>
  )
}
