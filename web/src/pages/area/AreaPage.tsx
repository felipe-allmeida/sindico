import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ChangeEvent } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAddAreaPhotos, useAreas, useRemoveArea, useRemoveAreaPhoto, useSaveArea } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type CommonArea, type AreaBooking, type AreaShift } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Photo, acceptedPhotos } from '../../components/features/files/Photo'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { visuallyHidden } from '../../theme/theme'
import { Input } from '../../components/design-system/input/Input'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Checkbox } from '../../components/design-system/checkbox/Checkbox'
import { RadioGroup } from '../../components/design-system/radio-group/RadioGroup'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { photoPath, pill, smallLink, muted } from '../../components/features/areas/look'

/** How many photos an area takes, as the API enforces. */
const maxPhotos = 6

/** The page of one area, where the team changes what is registered, keeps its photos and removes it. A new area starts here too. */
export function AreaPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const areas = useAreas()
  const remove = useRemoveArea()
  const area = areas.data?.find((a) => a.id === id)
  const back = <Link component={RouterLink} to="/areas" variant="body2" sx={smallLink}>‹ {t('Back to common areas')}</Link>

  if (!me.can(Permission.BuildingWrite)) return <Stack sx={{ gap: 2 }}>{back}<ErrorNote>{t('You do not have permission to do this.')}</ErrorNote></Stack>
  if (id === 'new') {
    return (
      <Stack sx={{ maxWidth: 820, gap: 2 }}>
        {back}
        <AreaForm onSaved={(saved) => navigate(`/areas/${saved.id}`)} onCancel={() => navigate('/areas')} />
        <Typography variant="body2" sx={muted}>{t('Save the area to add its photos.')}</Typography>
      </Stack>
    )
  }

  return (
    <Stack sx={{ maxWidth: 820, gap: 2 }}>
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
            <Typography sx={muted}>{t('The assistant will stop telling residents about this area.')}</Typography>
            {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
            <Box sx={{ mt: 1.5 }}>
              <Confirm label={t('Remove {{title}}', { title: area.name })} yes={t('Yes, remove it')} pending={remove.isPending}
                onConfirm={() => remove.mutate(area.id, { onSuccess: () => navigate('/areas') })} />
            </Box>
          </Card>
        </>
      )}
    </Stack>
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
    <Stack sx={{ gap: 1 }}>
      {photos.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {photos.map((photo) => (
            <Box component="li" key={photo.id} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
              <Photo path={photoPath(area.id, photo.id)} label={t('Photo of {{name}}', { name: area.name })} />
              {writes && (
                <Confirm as="link" label={t('Remove')} name={t('Remove photo {{file}}', { file: photo.fileName })} yes={t('Yes, remove it')}
                  pending={remove.isPending} onConfirm={() => remove.mutate({ id: area.id, photoId: photo.id })} sx={{ maxWidth: 112, justifyContent: 'center' }} />
              )}
            </Box>
          ))}
        </Box>
      )}
      {writes && photos.length < maxPhotos && (
        <Typography component="label" variant="body2" sx={pill}>
          {add.isPending ? t('Sending…') : t('Add photos')}
          <Box component="input" type="file" multiple accept={acceptedPhotos} sx={visuallyHidden} disabled={add.isPending} aria-label={t('Add photos of {{name}}', { name: area.name })}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              if (files.length > 0) add.mutate({ id: area.id, files })
            }} />
        </Typography>
      )}
      {writes && <Typography variant="caption" component="p" sx={muted}>{t('Up to {{count}} photos. The assistant sends them on WhatsApp to who asks about the area.', { count: maxPhotos })}</Typography>}
      {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
    </Stack>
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
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'minmax(0, 1fr) 160px' } }}>
          <Field label={t('Name')} htmlFor={`area-name-${id}`} error={missing ? t('Enter the name of the area.') : undefined}>
            <Input id={`area-name-${id}`} maxLength={80} aria-invalid={missing} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t('Capacity')} htmlFor={`area-capacity-${id}`} hint={t('People. Optional.')}>
            <Input id={`area-capacity-${id}`} inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))} />
          </Field>
        </Box>
        <Field label={t('Hours')} htmlFor={`area-hours-${id}`} hint={t('As you would tell a resident. Example: every day, from 6 am to 11 pm.')}>
          <Input id={`area-hours-${id}`} maxLength={200} value={hours} onChange={(e) => setHours(e.target.value)} />
        </Field>
        <Box component="fieldset" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: 1.5, borderRadius: 1.5, border: 1, borderColor: 'divider', p: 2 }}>
          <Typography component="legend" sx={{ px: 0.5, fontWeight: 600 }}>{t('Booking')}</Typography>
          <RadioGroup name={`area-booking-${id}`} label={t('How the area is booked')} row value={mode} onChange={(_, value) => setMode(value as AreaBooking['mode'])}
            options={[{ value: 'None', label: t('No booking needed') }, { value: 'Team', label: t('Booked with the management team') }, { value: 'Elsewhere', label: t('Booked somewhere else') }]} />

          {mode === 'Team' && <>
            <Checkbox label={t('The management team confirms each booking')} checked={needsApproval} onChange={(_, checked) => setNeedsApproval(checked)} />
            <Field label={t('Limit per person in a month')} htmlFor={`area-limit-${id}`} hint={t('How many bookings one person can have in this area in a month. Leave empty for no limit.')}>
              <Input id={`area-limit-${id}`} sx={{ maxWidth: 128 }} inputMode="numeric" maxLength={2} value={maxPerMonth} onChange={(e) => setMaxPerMonth(e.target.value.replace(/\D/g, ''))} />
            </Field>
            <RadioGroup name={`area-period-${id}`} label={t('Length of a booking')} row value={period} onChange={(_, value) => setPeriod(value as AreaBooking['period'])}
              options={[{ value: 'Day', label: t('One booking takes the whole day') }, { value: 'Shift', label: t('One booking takes a shift') }]} />
            {period === 'Shift' && (
              <Stack sx={{ gap: 1 }}>
                {shifts.map((shift, index) => (
                  <Box key={index} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 110px 110px auto', alignItems: 'center', gap: 1 }}>
                    <Input maxLength={30} placeholder={t('Night')} aria-label={t('Name of shift {{number}}', { number: index + 1 })}
                      value={shift.name} onChange={(e) => setShift(index, { name: e.target.value })} />
                    <Input type="time" aria-label={t('Start of shift {{number}}', { number: index + 1 })}
                      value={shift.start} onChange={(e) => setShift(index, { start: e.target.value })} />
                    <Input type="time" aria-label={t('End of shift {{number}}', { number: index + 1 })}
                      value={shift.end} onChange={(e) => setShift(index, { end: e.target.value })} />
                    <Link component="button" type="button" variant="body2" disabled={shifts.length === 1} onClick={() => setShifts(shifts.filter((_, i) => i !== index))}
                      aria-label={t('Remove shift {{number}}', { number: index + 1 })}
                      sx={{ ...smallLink, ...muted, '&:disabled': { opacity: 0.4, cursor: 'default' } }}>
                      {t('Remove')}
                    </Link>
                  </Box>
                ))}
                {shifts.length < maxShifts && (
                  <Link component="button" type="button" variant="body2" onClick={() => setShifts([...shifts, emptyShift])} sx={{ ...smallLink, fontWeight: 600 }}>
                    {t('Add shift')}
                  </Link>
                )}
              </Stack>
            )}
          </>}

          {mode === 'Elsewhere' && (
            <Field label={t('Address of the booking')} htmlFor={`area-link-${id}`} hint={t('The page where the resident books, such as the portal of the administration company.')}>
              <Input id={`area-link-${id}`} type="url" maxLength={300} placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
            </Field>
          )}

          {mode !== 'None' && (
            <Field label={t('How to book')} htmlFor={`area-notes-${id}`} hint={t('Optional. What the resident has to know to book: how far ahead, fee, who to talk to.')}>
              <Textarea id={`area-notes-${id}`} rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          )}
        </Box>
        <Field label={t('Rules')} htmlFor={`area-rules-${id}`} hint={t('Optional. What a resident has to know to use the space.')}>
          <Textarea id={`area-rules-${id}`} rows={4} maxLength={2000} value={rules} onChange={(e) => setRules(e.target.value)} />
        </Field>
        {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{save.isPending ? t('Sending…') : t('Save')}</Button>
          <Button variant="outlined" color="inherit" onClick={onCancel}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
