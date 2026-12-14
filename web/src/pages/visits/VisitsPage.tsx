import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddVisitPhotos, useRecordVisit, useVisits, useVoidVisit } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Visit, type Visits } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Photo, acceptedPhotos } from '../../components/features/files/Photo'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Input } from '../../components/design-system/input/Input'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { currentMonth, fullDate, monthName, shiftMonth, todayISO, whenLabel } from '../../lib/dates'
import { shrinkPhoto } from '../../lib/images'
import { weekLabel, weekStateLabel, weekTone } from '../../lib/labels'
import { newVisitSchema, reasonSchema, type NewVisitForm, type ReasonForm } from '../../lib/schemas'
import { VisitsLine } from '../../components/features/service/VisitsLine'

/** The most photos a visit takes, as the API enforces. */
export const maxPhotos = 8

/** A small form inside a visit, framed by a line. */
const innerForm = { display: 'flex', flexDirection: 'column', borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }
/** The buttons at the end of a form, side by side. */
const actions = { display: 'flex', gap: 1 }

export function VisitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.ServiceWrite)
  const [month, setMonth] = useState(currentMonth())
  const [adding, setAdding] = useState(false)
  const visits = useVisits(month)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 900 }}>
      <PageHeader title={t('Visits')} description={t('The manager records here what was seen in each visit to the building. Everyone in the building sees this screen.')}>
      {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Record visit')}</Button>}
      </PageHeader>

      {adding && <NewVisit onClose={() => setAdding(false)} />}

      <Box component="nav" aria-label={t('Month')} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <Typography component="b" variant="title" sx={{ minWidth: 176, textAlign: 'center', '&::first-letter': { textTransform: 'uppercase' } }}>{monthName(month)}</Typography>
        <Button variant="outlined" color="inherit" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
      </Box>

      {visits.isPending && <Loading />}
      {visits.isError && <ErrorNote>{errorMessage(visits.error)}</ErrorNote>}
      {visits.data && (
        <Card title={t('Weeks of the month')}>
          <VisitsLine visits={visits.data} />
          <Weeks weeks={visits.data.weeks} />
          <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>{t('A week runs from Monday to Sunday and counts in the month of its Monday.')}</Typography>
        </Card>
      )}
      {visits.data?.items.length === 0 && <EmptyState>{t('No visits recorded in these weeks.')}</EmptyState>}
      {visits.data?.items.map((visit) => <VisitCard key={visit.id} visit={visit} writes={writes} />)}
    </Box>
  )
}

function Weeks({ weeks }: { weeks: Visits['weeks'] }) {
  return (
    <Box sx={{ mt: 1.5 }}>
      <List dividers>
        {weeks.map((week) => (
          <ListItem key={week.start}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
            <Box component="span" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{weekLabel(week)}</Box>
            <StatusTag tone={weekTone(week.state)}>
              {weekStateLabel(week.state)}
            </StatusTag>
          </Box></ListItem>
        ))}
      </List>
    </Box>
  )
}

function VisitCard({ visit, writes }: { visit: Visit; writes: boolean }) {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'photos' | 'void'>('none')
  const voided = visit.voidReason !== null

  return (
    <Card>
      <Box component="article" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.5 }}>
          <Typography variant="title" component="h2" sx={[{ lineHeight: 1.375 }, voided && { color: 'text.secondary', textDecoration: 'line-through' }]}>
            {t('Visit on {{date}}', { date: fullDate(visit.date) })}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Recorded {{when}}', { when: whenLabel(visit.recordedAt) })}</Typography>
        </Box>
        {voided && <Typography sx={{ fontWeight: 600, color: 'error.main' }}>{t('Cancelled: {{reason}}', { reason: visit.voidReason })}</Typography>}
        <Typography sx={[{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, voided && { color: 'text.secondary' }]}>{visit.notes}</Typography>
        {!voided && visit.photos.length > 0 && (
          <Box component="ul" aria-label={t('Photos')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {visit.photos.map((photo, index) => (
              <li key={photo.id}>
                <Photo path={`/service/visits/${visit.id}/photos/${photo.id}`}
                  label={t('Photo {{number}} of the visit on {{date}}', { number: index + 1, date: fullDate(visit.date) })} />
              </li>
            ))}
          </Box>
        )}

        {writes && !voided && action === 'none' && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
            {visit.photos.length < maxPhotos && (
              <MuiLink component="button" type="button" onClick={() => setAction('photos')} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('Add photos')}</MuiLink>
            )}
            <MuiLink component="button" type="button" onClick={() => setAction('void')} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('Cancel visit')}</MuiLink>
          </Box>
        )}
        {action === 'photos' && <PhotosForm visit={visit} onClose={() => setAction('none')} />}
        {action === 'void' && <VoidForm visit={visit} onClose={() => setAction('none')} />}
      </Box>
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
      <Box component="input" id={id} type="file" multiple accept={acceptedPhotos}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const chosen = [...(e.target.files ?? [])]
          setCut(chosen.length > room)
          onChange(chosen.slice(0, room))
        }}
        sx={{
          display: 'block', width: '100%', typography: 'body2', color: 'text.secondary',
          '&::file-selector-button': {
            font: 'inherit', mr: 1.5, borderRadius: 999, border: 1, borderColor: 'divider', bgcolor: 'background.paper',
            px: 1.5, py: 0.75, fontWeight: 600, color: 'text.primary',
          },
        }} />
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
    <Box component="form" onSubmit={submit} noValidate sx={[innerForm, { gap: 1.5 }]}>
      <PhotosField id={id} room={maxPhotos - visit.photos.length} onChange={setPhotos} />
      {add.data && add.data.failedPhotos > 0 && <FailedPhotos count={add.data.failedPhotos} />}
      <Box sx={actions}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={add.isPending || photos.length === 0}>{add.isPending ? t('Sending…') : t('Send photos')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Box>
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
    <Box component="form" onSubmit={submit} noValidate sx={[innerForm, { gap: 1 }]}>
      <Field label={t('Why this visit is being cancelled')} htmlFor={id} error={error}
        hint={t('It stays in the list with this reason and stops counting for the week.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <Box sx={actions}>
        <Button type="submit" fullWidth={false} variant="outlined" color="error" disabled={cancel.isPending}>{t('Cancel visit')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Keep it')}</Button>
      </Box>
    </Box>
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
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.5 }}>
          <FailedPhotos count={failed} />
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Close')}</Button>
        </Box>
      </Card>
    )
  }

  return (
    <Card title={t('Record visit')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ maxWidth: 200 }}>
          <Field label={t('Day of the visit')} htmlFor="visit-date" error={errors.date?.message}>
            <Input id="visit-date" type="date" max={todayISO()} aria-invalid={!!errors.date} {...form.register('date')} />
          </Field>
        </Box>
        <Field label={t('What was seen')} htmlFor="visit-notes" error={errors.notes?.message}
          hint={t('The whole building reads this. A visit cannot be edited afterwards, only cancelled.')}>
          <Textarea id="visit-notes" rows={5} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        <PhotosField id="visit-photos" room={maxPhotos} onChange={setPhotos} />
        {record.isError && <ErrorNote>{errorMessage(record.error)}</ErrorNote>}
        <Box sx={actions}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={record.isPending}>{record.isPending ? t('Sending…') : t('Save visit')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
