import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAddAreaPhotos, useAreas, useRemoveArea, useRemoveAreaPhoto, useSaveArea } from '../api/queries'
import { download, errorMessage } from '../api/client'
import { Permission, type CommonArea, type AreaBooking, type AreaShift } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Photo, acceptedPhotos } from '../components/files'
import { Button, Card, ErrorNote, Field, Loading, cx, inputClass } from '../components/ui'

/** How many photos an area takes, as the API enforces. */
const maxPhotos = 6
/** How long each photo of an area stays on its card before the next one, in milliseconds. */
const photoTurn = 4000

const photoPath = (areaId: string, photoId: string) => `/building/areas/${areaId}/photos/${photoId}/file`

export function AreasPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const areas = useAreas()

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Common areas')}</h1>
          <p className="text-muted">{t('Hours, capacity and rules of the shared spaces. The WhatsApp assistant answers residents from what is registered here.')}</p>
        </div>
        {writes && (
          <Link to="/areas/new" className="inline-flex items-center justify-center rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-accent-ink hover:brightness-110">
            {t('Add area')}
          </Link>
        )}
      </header>

      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data?.length === 0 && <p className="text-muted">{t('No common areas yet.')}</p>}
      {/* The cards share the width of the screen and each row has one height, so no card leaves a hole under it. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-3">
        {areas.data?.map((area) => <AreaCard key={area.id} area={area} writes={writes} />)}
      </div>
    </div>
  )
}

/** One area as a card: its photos on top, one at a time, and what is registered about it below. */
function AreaCard({ area, writes }: { area: CommonArea; writes: boolean }) {
  const { t } = useTranslation()

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <AreaCover area={area} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h2 className="text-[17px] font-bold">{area.name}</h2>
        <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-x-4 gap-y-2 text-[15px]">
          <dt className="text-muted">{t('Hours')}</dt>
          <dd>{area.hours || t('Not informed')}</dd>
          <dt className="text-muted">{t('Capacity')}</dt>
          <dd>{area.capacity === null ? t('Not informed') : t('{{count}} people', { count: area.capacity })}</dd>
          <dt className="text-muted">{t('Booking')}</dt>
          <dd><BookingLine area={area} /></dd>
          {area.rules && <>
            <dt className="text-muted">{t('Rules')}</dt>
            <dd className="whitespace-pre-line">{area.rules}</dd>
          </>}
        </dl>
        {writes && (
          <Link to={`/areas/${area.id}`} aria-label={t('Edit {{name}}', { name: area.name })}
            className="mt-auto w-fit rounded-full border border-line px-3 py-1.5 text-[14px] font-semibold hover:border-accent">
            {t('Edit')}
          </Link>
        )}
      </div>
    </article>
  )
}

/** The top of a card: the photos of the area taking turns, or a note when it has none. */
function AreaCover({ area }: { area: CommonArea }) {
  const { t } = useTranslation()
  const photos = area.photos ?? []
  const [turn, setTurn] = useState(0)
  const [held, setHeld] = useState(false)
  const shown = photos.length === 0 ? null : photos[turn % photos.length]

  useEffect(() => {
    if (photos.length < 2 || held) return
    const timer = setInterval(() => setTurn((n) => n + 1), photoTurn)
    return () => clearInterval(timer)
  }, [photos.length, held])

  // The same address the thumbnails use, so a photo is fetched once.
  const path = shown ? photoPath(area.id, shown.id) : ''
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    enabled: shown !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  return (
    <div className="relative aspect-[16/10] bg-paper" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      {shown === null && <p className="grid h-full place-items-center text-[14px] text-muted">{t('No photo yet')}</p>}
      {shown !== null && photo.isError && <p className="grid h-full place-items-center text-[14px] text-muted">{t('Photo unavailable')}</p>}
      {shown !== null && photo.data && (
        <a href={photo.data} target="_blank" rel="noopener" className="block h-full">
          <img src={photo.data} alt={t('Photo of {{name}}', { name: area.name })} className="h-full w-full object-cover" />
        </a>
      )}
      {photos.length > 1 && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
          {photos.map((p, i) => (
            <button key={p.id} type="button" onClick={() => setTurn(i)} aria-current={i === turn % photos.length}
              aria-label={t('Photo {{number}} of {{total}}', { number: i + 1, total: photos.length })}
              className={cx('size-2.5 rounded-full border border-white/80', i === turn % photos.length ? 'bg-white' : 'bg-black/40')} />
          ))}
        </div>
      )}
    </div>
  )
}

/** The page of one area, where the team changes what is registered, keeps its photos and removes it. A new area starts here too. */
export function AreaPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const areas = useAreas()
  const remove = useRemoveArea()
  const [confirming, setConfirming] = useState(false)
  const area = areas.data?.find((a) => a.id === id)
  const back = <Link to="/areas" className="w-fit text-[14.5px] underline underline-offset-4">‹ {t('Back to common areas')}</Link>

  if (!me.can(Permission.BuildingWrite)) return <div className="flex flex-col gap-4">{back}<ErrorNote>{t('You do not have permission to do this.')}</ErrorNote></div>
  if (id === 'new') {
    return (
      <div className="flex max-w-[820px] flex-col gap-4">
        {back}
        <AreaForm onSaved={(saved) => navigate(`/areas/${saved.id}`)} onCancel={() => navigate('/areas')} />
        <p className="text-[14px] text-muted">{t('Save the area to add its photos.')}</p>
      </div>
    )
  }

  return (
    <div className="flex max-w-[820px] flex-col gap-4">
      {back}
      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data && !area && <ErrorNote>{t('Not found.')}</ErrorNote>}
      {area && (
        <>
          <AreaForm key={area.id} area={area} onSaved={() => navigate('/areas')} onCancel={() => navigate('/areas')} />
          <Card title={t('Photos')}>
            <AreaPhotos area={area} writes />
          </Card>
          <Card title={t('Remove area')}>
            <p className="text-[15px] text-muted">{t('The assistant will stop telling residents about this area.')}</p>
            {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
            <div className="mt-3 flex flex-wrap gap-2">
              {!confirming && <Button variant="danger" onClick={() => setConfirming(true)}>{t('Remove {{title}}', { title: area.name })}</Button>}
              {confirming && <>
                <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(area.id, { onSuccess: () => navigate('/areas') })}>{t('Yes, remove it')}</Button>
                <Button variant="ghost" onClick={() => setConfirming(false)}>{t('Keep it')}</Button>
              </>}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

/** The photos of an area, which the assistant sends on WhatsApp, with the means to add and remove them. */
function AreaPhotos({ area, writes }: { area: CommonArea; writes: boolean }) {
  const { t } = useTranslation()
  const add = useAddAreaPhotos()
  const remove = useRemoveAreaPhoto()
  const photos = area.photos ?? []
  if (photos.length === 0 && !writes) return null

  return (
    <div className="flex flex-col gap-2">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photos.map((photo) => (
            <li key={photo.id} className="flex flex-col items-center gap-1">
              <Photo path={photoPath(area.id, photo.id)} label={t('Photo of {{name}}', { name: area.name })} />
              {writes && (
                <button type="button" disabled={remove.isPending} onClick={() => remove.mutate({ id: area.id, photoId: photo.id })}
                  aria-label={t('Remove photo {{file}}', { file: photo.fileName })} className="text-[13px] text-muted underline underline-offset-4 disabled:opacity-60">
                  {t('Remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {writes && photos.length < maxPhotos && (
        <label className="w-fit cursor-pointer rounded-full border border-line px-3 py-1.5 text-[14px] font-semibold hover:border-accent">
          {add.isPending ? t('Sending…') : t('Add photos')}
          <input type="file" multiple accept={acceptedPhotos} className="sr-only" disabled={add.isPending} aria-label={t('Add photos of {{name}}', { name: area.name })}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              if (files.length > 0) add.mutate({ id: area.id, files })
            }} />
        </label>
      )}
      {writes && <p className="text-[13px] text-muted">{t('Up to {{count}} photos. The assistant sends them on WhatsApp to who asks about the area.', { count: maxPhotos })}</p>}
      {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
    </div>
  )
}

/** How the area is booked, in a line or two: with the team and for which period, or where else, with the link. */
function BookingLine({ area }: { area: CommonArea }) {
  const { t } = useTranslation()
  const booking = area.booking
  if (!area.needsBooking) return <>{t('No booking needed')}</>
  if (booking?.mode === 'Elsewhere') {
    return (
      <>
        {booking.link
          ? <a href={booking.link} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-4">{t('Book on another site')}</a>
          : t('Booked outside this system')}
        {booking.notes && <span className="block whitespace-pre-line text-[14px] text-muted">{booking.notes}</span>}
      </>
    )
  }
  return (
    <>
      {booking?.period === 'Shift'
        ? t('By shift: {{shifts}}', { shifts: booking.shifts.map((s) => `${s.name} (${s.start}–${s.end})`).join(', ') })
        : t('For the whole day')}
      <Link to={`/reservations?area=${area.id}`} className="block w-fit font-semibold underline underline-offset-4">{t('Book')}</Link>
      {booking?.notes && <span className="block whitespace-pre-line text-[14px] text-muted">{booking.notes}</span>}
    </>
  )
}

const emptyShift: AreaShift = { name: '', start: '', end: '' }
const maxShifts = 4

function AreaForm({ area, onSaved, onCancel }: { area?: CommonArea; onSaved: (area: CommonArea) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const save = useSaveArea()
  const [name, setName] = useState(area?.name ?? '')
  const [hours, setHours] = useState(area?.hours ?? '')
  const [capacity, setCapacity] = useState(area?.capacity?.toString() ?? '')
  const [mode, setMode] = useState<AreaBooking['mode']>(area?.booking?.mode ?? (area?.needsBooking ? 'Team' : 'None'))
  const [period, setPeriod] = useState<AreaBooking['period']>(area?.booking?.period ?? 'Day')
  const [shifts, setShifts] = useState<AreaShift[]>(area?.booking?.shifts.length ? area.booking.shifts : [emptyShift])
  const [link, setLink] = useState(area?.booking?.link ?? '')
  const [notes, setNotes] = useState(area?.booking?.notes ?? '')
  const [needsApproval, setNeedsApproval] = useState(area?.booking?.needsApproval ?? true)
  const [maxPerMonth, setMaxPerMonth] = useState(area?.booking?.maxPerMonth?.toString() ?? '')
  const setShift = (index: number, change: Partial<AreaShift>) => setShifts(shifts.map((s, i) => (i === index ? { ...s, ...change } : s)))
  const [rules, setRules] = useState(area?.rules ?? '')
  const [missing, setMissing] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMissing(name.trim() === '')
    if (name.trim() === '') return
    const people = Number.parseInt(capacity, 10)
    const booking: AreaBooking = { mode, period, shifts: mode === 'Team' && period === 'Shift' ? shifts : [], link: mode === 'Elsewhere' ? link : '', notes: mode === 'None' ? '' : notes, needsApproval, maxPerMonth: mode === 'Team' && maxPerMonth !== '' ? Number.parseInt(maxPerMonth, 10) : null }
    const body = { name, hours, capacity: Number.isNaN(people) ? null : people, needsBooking: mode !== 'None', rules, booking }
    const saved = await save.mutateAsync({ id: area?.id, body }).catch(() => null)
    if (saved) onSaved(saved)
  }

  const id = area?.id ?? 'new'
  return (
    <Card title={area ? t('Edit {{name}}', { name: area.name }) : t('Add area')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
          <Field label={t('Name')} htmlFor={`area-name-${id}`} error={missing ? t('Enter the name of the area.') : undefined}>
            <input id={`area-name-${id}`} className={inputClass} maxLength={80} aria-invalid={missing} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t('Capacity')} htmlFor={`area-capacity-${id}`} hint={t('People. Optional.')}>
            <input id={`area-capacity-${id}`} className={inputClass} inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))} />
          </Field>
        </div>
        <Field label={t('Hours')} htmlFor={`area-hours-${id}`} hint={t('As you would tell a resident. Example: every day, from 6 am to 11 pm.')}>
          <input id={`area-hours-${id}`} className={inputClass} maxLength={200} value={hours} onChange={(e) => setHours(e.target.value)} />
        </Field>
        <fieldset className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <legend className="px-1 text-[15px] font-semibold">{t('Booking')}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            {([['None', t('No booking needed')], ['Team', t('Booked with the management team')], ['Elsewhere', t('Booked somewhere else')]] as const).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name={`area-booking-${id}`} className="size-4 accent-accent" checked={mode === value} onChange={() => setMode(value)} />
                {label}
              </label>
            ))}
          </div>

          {mode === 'Team' && <>
            <label className="flex items-center gap-2 text-[15px]">
              <input type="checkbox" className="size-4 accent-accent" checked={needsApproval} onChange={(e) => setNeedsApproval(e.target.checked)} />
              {t('The management team confirms each booking')}
            </label>
            <Field label={t('Limit per person in a month')} htmlFor={`area-limit-${id}`} hint={t('How many bookings one person can have in this area in a month. Leave empty for no limit.')}>
              <input id={`area-limit-${id}`} className={cx(inputClass, 'max-w-32')} inputMode="numeric" maxLength={2} value={maxPerMonth} onChange={(e) => setMaxPerMonth(e.target.value.replace(/\D/g, ''))} />
            </Field>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
              {([['Day', t('One booking takes the whole day')], ['Shift', t('One booking takes a shift')]] as const).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input type="radio" name={`area-period-${id}`} className="size-4 accent-accent" checked={period === value} onChange={() => setPeriod(value)} />
                  {label}
                </label>
              ))}
            </div>
            {period === 'Shift' && (
              <div className="flex flex-col gap-2">
                {shifts.map((shift, index) => (
                  <div key={index} className="grid grid-cols-[minmax(0,1fr)_110px_110px_auto] items-center gap-2">
                    <input className={inputClass} maxLength={30} placeholder={t('Night')} aria-label={t('Name of shift {{number}}', { number: index + 1 })}
                      value={shift.name} onChange={(e) => setShift(index, { name: e.target.value })} />
                    <input type="time" className={inputClass} aria-label={t('Start of shift {{number}}', { number: index + 1 })}
                      value={shift.start} onChange={(e) => setShift(index, { start: e.target.value })} />
                    <input type="time" className={inputClass} aria-label={t('End of shift {{number}}', { number: index + 1 })}
                      value={shift.end} onChange={(e) => setShift(index, { end: e.target.value })} />
                    <button type="button" disabled={shifts.length === 1} onClick={() => setShifts(shifts.filter((_, i) => i !== index))}
                      aria-label={t('Remove shift {{number}}', { number: index + 1 })} className="text-[14px] text-muted underline underline-offset-4 disabled:opacity-40">
                      {t('Remove')}
                    </button>
                  </div>
                ))}
                {shifts.length < maxShifts && (
                  <button type="button" onClick={() => setShifts([...shifts, emptyShift])} className="w-fit text-[14px] font-semibold underline underline-offset-4">
                    {t('Add shift')}
                  </button>
                )}
              </div>
            )}
          </>}

          {mode === 'Elsewhere' && (
            <Field label={t('Address of the booking')} htmlFor={`area-link-${id}`} hint={t('The page where the resident books, such as the portal of the administration company.')}>
              <input id={`area-link-${id}`} type="url" className={inputClass} maxLength={300} placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
            </Field>
          )}

          {mode !== 'None' && (
            <Field label={t('How to book')} htmlFor={`area-notes-${id}`} hint={t('Optional. What the resident has to know to book: how far ahead, fee, who to talk to.')}>
              <textarea id={`area-notes-${id}`} rows={2} className={inputClass} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          )}
        </fieldset>
        <Field label={t('Rules')} htmlFor={`area-rules-${id}`} hint={t('Optional. What a resident has to know to use the space.')}>
          <textarea id={`area-rules-${id}`} rows={4} className={inputClass} maxLength={2000} value={rules} onChange={(e) => setRules(e.target.value)} />
        </Field>
        {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>{save.isPending ? t('Sending…') : t('Save')}</Button>
          <Button variant="ghost" onClick={onCancel}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
