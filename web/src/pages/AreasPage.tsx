import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAddAreaPhotos, useAreas, useRemoveArea, useRemoveAreaPhoto, useSaveArea } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type CommonArea } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Photo, acceptedPhotos } from '../components/files'
import { Button, Card, ErrorNote, Field, Loading, inputClass } from '../components/ui'

/** How many photos an area takes, as the API enforces. */
const maxPhotos = 6

export function AreasPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const areas = useAreas()
  // The area being edited: 'new' for a new one, an id for an existing one.
  const [editing, setEditing] = useState<string | null>(null)

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Common areas')}</h1>
          <p className="text-muted">{t('Hours, capacity and rules of the shared spaces. The WhatsApp assistant answers residents from what is registered here.')}</p>
        </div>
        {writes && editing === null && <Button onClick={() => setEditing('new')}>{t('Add area')}</Button>}
      </header>

      {editing === 'new' && <div className="max-w-[820px]"><AreaForm onClose={() => setEditing(null)} /></div>}

      {areas.isPending && <Loading />}
      {areas.isError && <ErrorNote>{errorMessage(areas.error)}</ErrorNote>}
      {areas.data?.length === 0 && editing !== 'new' && <p className="text-muted">{t('No common areas yet.')}</p>}
      {/* The cards share the width of the screen, so a wide screen is not left half empty. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,380px),1fr))] items-start gap-3">
        {areas.data?.map((area) => editing === area.id
          ? <div key={area.id} className="col-span-full max-w-[820px]"><AreaForm area={area} onClose={() => setEditing(null)} /></div>
          : <AreaCard key={area.id} area={area} writes={writes} onEdit={() => setEditing(area.id)} />)}
      </div>
    </div>
  )
}

function AreaCard({ area, writes, onEdit }: { area: CommonArea; writes: boolean; onEdit: () => void }) {
  const { t } = useTranslation()
  const remove = useRemoveArea()
  const [confirming, setConfirming] = useState(false)

  return (
    <Card title={area.name}>
      <dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-x-4 gap-y-2 text-[15px]">
        <dt className="text-muted">{t('Hours')}</dt>
        <dd>{area.hours || t('Not informed')}</dd>
        <dt className="text-muted">{t('Capacity')}</dt>
        <dd>{area.capacity === null ? t('Not informed') : t('{{count}} people', { count: area.capacity })}</dd>
        <dt className="text-muted">{t('Booking')}</dt>
        <dd>{area.needsBooking ? t('It has to be booked') : t('No booking needed')}</dd>
        {area.rules && <>
          <dt className="text-muted">{t('Rules')}</dt>
          <dd className="whitespace-pre-line">{area.rules}</dd>
        </>}
      </dl>
      <AreaPhotos area={area} writes={writes} />
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      {writes && !confirming && (
        <div className="mt-3 flex gap-4">
          <button type="button" onClick={onEdit} aria-label={t('Edit {{name}}', { name: area.name })}
            className="text-[14px] text-muted underline underline-offset-4">{t('Edit')}</button>
          <button type="button" onClick={() => setConfirming(true)} aria-label={t('Remove {{title}}', { title: area.name })}
            className="text-[14px] text-muted underline underline-offset-4">{t('Remove')}</button>
        </div>
      )}
      {writes && confirming && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-muted">{t('The assistant will stop telling residents about this area.')}</span>
          <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(area.id)}>{t('Remove area')}</Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>{t('Keep it')}</Button>
        </div>
      )}
    </Card>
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
    <div className="mt-3 flex flex-col gap-2">
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photos.map((photo) => (
            <li key={photo.id} className="flex flex-col items-center gap-1">
              <Photo path={`/building/areas/${area.id}/photos/${photo.id}/file`} label={t('Photo of {{name}}', { name: area.name })} />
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

function AreaForm({ area, onClose }: { area?: CommonArea; onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSaveArea()
  const [name, setName] = useState(area?.name ?? '')
  const [hours, setHours] = useState(area?.hours ?? '')
  const [capacity, setCapacity] = useState(area?.capacity?.toString() ?? '')
  const [needsBooking, setNeedsBooking] = useState(area?.needsBooking ?? false)
  const [rules, setRules] = useState(area?.rules ?? '')
  const [missing, setMissing] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMissing(name.trim() === '')
    if (name.trim() === '') return
    const people = Number.parseInt(capacity, 10)
    const body = { name, hours, capacity: Number.isNaN(people) ? null : people, needsBooking, rules }
    const ok = await save.mutateAsync({ id: area?.id, body }).then(() => true, () => false)
    if (ok) onClose()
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
        <label className="flex items-center gap-2 text-[15px] font-semibold">
          <input type="checkbox" className="size-4 accent-accent" checked={needsBooking} onChange={(e) => setNeedsBooking(e.target.checked)} />
          {t('It has to be booked')}
        </label>
        <Field label={t('Rules')} htmlFor={`area-rules-${id}`} hint={t('Optional. What a resident has to know to use the space.')}>
          <textarea id={`area-rules-${id}`} rows={4} className={inputClass} maxLength={2000} value={rules} onChange={(e) => setRules(e.target.value)} />
        </Field>
        {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={save.isPending}>{save.isPending ? t('Sending…') : t('Save')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
