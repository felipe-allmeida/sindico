import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddVisitPhotos, useRecordVisit, useVisits, useVoidVisit } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Visit, type Visits } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Photo, acceptedPhotos } from '../components/files'
import { Button, Card, ErrorNote, Field, Loading, cx, inputClass } from '../components/ui'
import { currentMonth, fullDate, monthName, shiftMonth, todayISO, whenLabel } from '../lib/dates'
import { shrinkPhoto } from '../lib/images'
import { weekLabel, weekStateLabel, weekTone } from '../lib/labels'
import { newVisitSchema, reasonSchema, type NewVisitForm, type ReasonForm } from '../lib/schemas'

/** The most photos a visit takes, as the API enforces. */
export const maxPhotos = 8

export function VisitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.ServiceWrite)
  const [month, setMonth] = useState(currentMonth())
  const [adding, setAdding] = useState(false)
  const visits = useVisits(month)

  return (
    <div className="flex max-w-[900px] flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Visits')}</h1>
          <p className="text-muted">{t('The manager records here what was seen in each visit to the building. Everyone in the building sees this screen.')}</p>
        </div>
        {writes && !adding && <Button onClick={() => setAdding(true)}>{t('Record visit')}</Button>}
      </header>

      {adding && <NewVisit onClose={() => setAdding(false)} />}

      <nav aria-label={t('Month')} className="flex items-center gap-3">
        <Button variant="ghost" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <b className="min-w-[11rem] text-center font-display text-[19px] first-letter:uppercase">{monthName(month)}</b>
        <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
      </nav>

      {visits.isPending && <Loading />}
      {visits.isError && <ErrorNote>{errorMessage(visits.error)}</ErrorNote>}
      {visits.data && (
        <Card title={t('Weeks of the month')}>
          <VisitsLine visits={visits.data} />
          <Weeks weeks={visits.data.weeks} />
          <p className="mt-3 text-[13px] text-muted">{t('A week runs from Monday to Sunday and counts in the month of its Monday.')}</p>
        </Card>
      )}
      {visits.data?.items.length === 0 && <p className="text-muted">{t('No visits recorded in these weeks.')}</p>}
      {visits.data?.items.map((visit) => <VisitCard key={visit.id} visit={visit} writes={writes} />)}
    </div>
  )
}

/** How the visit commitment of the contract stands, in words. */
export function VisitsLine({ visits }: { visits: Pick<Visits, 'kept' | 'missed' | 'keptPercent' | 'required' | 'period' | 'monthVisits'> }) {
  const { t } = useTranslation()
  const { kept, missed, keptPercent: percent, required, period, monthVisits } = visits
  if (period === 'Month') {
    if (percent === null) return <p className="text-muted">{t('The visits have not started counting yet.')}</p>
    return (
      <p>
        <b className="font-semibold">{t('{{made}} of {{count}} visits made in the month.', { made: monthVisits, count: required })}</b>{' '}
        {missed > 0 && <b className="font-semibold text-danger">{t('The month ended without the promised visits.')}</b>}
      </p>
    )
  }
  if (percent === null) return <p className="text-muted">{t('No week has been judged yet.')}</p>
  return (
    <p>
      <b className="font-semibold">{required === 1
        ? t('{{kept}} of {{count}} weeks with a visit ({{percent}}%).', { kept, count: kept + missed, percent })
        : t('{{kept}} of {{count}} weeks with the promised visits ({{percent}}%).', { kept, count: kept + missed, percent })}</b>{' '}
      {missed > 0 && <b className="font-semibold text-danger">{required === 1
        ? t('{{count}} weeks without a visit.', { count: missed })
        : t('{{count}} weeks without the promised visits.', { count: missed })}</b>}
    </p>
  )
}

const tone = {
  good: 'bg-good-soft text-good',
  wait: 'bg-flag-soft text-flag',
  bad: 'bg-danger-soft text-danger',
  off: 'border border-line text-muted',
}

function Weeks({ weeks }: { weeks: Visits['weeks'] }) {
  return (
    <ul className="mt-3 flex flex-col divide-y divide-line">
      {weeks.map((week) => (
        <li key={week.start} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0">
          <span className="font-semibold tabular-nums">{weekLabel(week)}</span>
          <span className={cx('whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13.5px] font-semibold', tone[weekTone(week.state)])}>
            {weekStateLabel(week.state)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function VisitCard({ visit, writes }: { visit: Visit; writes: boolean }) {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'photos' | 'void'>('none')
  const voided = visit.voidReason !== null

  return (
    <Card>
      <article className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className={cx('text-[19px] font-bold leading-snug', voided && 'text-muted line-through')}>{t('Visit on {{date}}', { date: fullDate(visit.date) })}</h2>
          <span className="text-[13.5px] text-muted">{t('Recorded {{when}}', { when: whenLabel(visit.recordedAt) })}</span>
        </div>
        {voided && <p className="font-semibold text-danger">{t('Cancelled: {{reason}}', { reason: visit.voidReason })}</p>}
        <p className={cx('whitespace-pre-wrap break-words', voided && 'text-muted')}>{visit.notes}</p>
        {!voided && visit.photos.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label={t('Photos')}>
            {visit.photos.map((photo, index) => (
              <li key={photo.id}>
                <Photo path={`/service/visits/${visit.id}/photos/${photo.id}`}
                  label={t('Photo {{number}} of the visit on {{date}}', { number: index + 1, date: fullDate(visit.date) })} />
              </li>
            ))}
          </ul>
        )}

        {writes && !voided && action === 'none' && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
            {visit.photos.length < maxPhotos && (
              <button type="button" onClick={() => setAction('photos')} className="font-semibold text-accent underline underline-offset-4">{t('Add photos')}</button>
            )}
            <button type="button" onClick={() => setAction('void')} className="text-muted underline underline-offset-4">{t('Cancel visit')}</button>
          </div>
        )}
        {action === 'photos' && <PhotosForm visit={visit} onClose={() => setAction('none')} />}
        {action === 'void' && <VoidForm visit={visit} onClose={() => setAction('none')} />}
      </article>
    </Card>
  )
}

/** A field for the photos of a visit. It keeps at most `room` photos and says so when more are chosen. */
function PhotosField({ id, room, onChange }: { id: string; room: number; onChange: (photos: File[]) => void }) {
  const { t } = useTranslation()
  const [cut, setCut] = useState(false)

  return (
    <Field label={t('Photos (optional)')} htmlFor={id}
      error={cut ? t('Only the first {{count}} photos will be sent.', { count: room }) : undefined}
      hint={t('Up to {{count}} photos. They are made smaller before being sent.', { count: room })}>
      <input id={id} type="file" multiple accept={acceptedPhotos}
        onChange={(e) => {
          const chosen = [...(e.target.files ?? [])]
          setCut(chosen.length > room)
          onChange(chosen.slice(0, room))
        }}
        className="block w-full text-[14.5px] text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:font-semibold file:text-ink" />
    </Field>
  )
}

function FailedPhotos({ count }: { count: number }) {
  const { t } = useTranslation()
  return <ErrorNote>{t('{{count}} photos could not be sent. Try again with "Add photos".', { count })}</ErrorNote>
}

function PhotosForm({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const { t } = useTranslation()
  const add = useAddVisitPhotos()
  const [photos, setPhotos] = useState<File[]>([])
  const id = `photos-${visit.id}`

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (photos.length === 0) return
    const small = await Promise.all(photos.map(shrinkPhoto))
    const result = await add.mutateAsync({ id: visit.id, photos: small })
    if (result.failedPhotos === 0) onClose()
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-lg border border-line p-3">
      <PhotosField id={id} room={maxPhotos - visit.photos.length} onChange={setPhotos} />
      {add.data && add.data.failedPhotos > 0 && <FailedPhotos count={add.data.failedPhotos} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={add.isPending || photos.length === 0}>{add.isPending ? t('Sending…') : t('Send photos')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function VoidForm({ visit, onClose }: { visit: Visit; onClose: () => void }) {
  const { t } = useTranslation()
  const cancel = useVoidVisit()
  const form = useForm<ReasonForm>({ resolver: zodResolver(reasonSchema), defaultValues: { reason: '' } })
  const error = form.formState.errors.reason?.message
  const id = `void-${visit.id}`

  const submit = form.handleSubmit(async ({ reason }) => {
    const ok = await cancel.mutateAsync({ id: visit.id, reason }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <Field label={t('Why this visit is being cancelled')} htmlFor={id} error={error}
        hint={t('It stays in the list with this reason and stops counting for the week.')}>
        <input id={id} className={inputClass} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={cancel.isPending}>{t('Cancel visit')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Keep it')}</Button>
      </div>
    </form>
  )
}

function NewVisit({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const record = useRecordVisit()
  const [photos, setPhotos] = useState<File[]>([])
  const form = useForm<NewVisitForm>({ resolver: zodResolver(newVisitSchema), defaultValues: { date: todayISO(), notes: '' } })
  const errors = form.formState.errors
  const failed = record.data?.failedPhotos ?? 0

  const submit = form.handleSubmit(async ({ date, notes }) => {
    const small = await Promise.all(photos.map(shrinkPhoto))
    const result = await record.mutateAsync({ date, notes, photos: small }).catch(() => null)
    if (result?.failedPhotos === 0) onClose()
  })

  // The visit is already recorded when only photos failed: the form gives way to the warning.
  if (failed > 0) {
    return (
      <Card title={t('Visit recorded')}>
        <div className="flex flex-col items-start gap-3">
          <FailedPhotos count={failed} />
          <Button variant="ghost" onClick={onClose}>{t('Close')}</Button>
        </div>
      </Card>
    )
  }

  return (
    <Card title={t('Record visit')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="max-w-[200px]">
          <Field label={t('Day of the visit')} htmlFor="visit-date" error={errors.date?.message}>
            <input id="visit-date" type="date" max={todayISO()} className={inputClass} aria-invalid={!!errors.date} {...form.register('date')} />
          </Field>
        </div>
        <Field label={t('What was seen')} htmlFor="visit-notes" error={errors.notes?.message}
          hint={t('The whole building reads this. A visit cannot be edited afterwards, only cancelled.')}>
          <textarea id="visit-notes" rows={5} className={inputClass} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        <PhotosField id="visit-photos" room={maxPhotos} onChange={setPhotos} />
        {record.isError && <ErrorNote>{errorMessage(record.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={record.isPending}>{record.isPending ? t('Sending…') : t('Save visit')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
