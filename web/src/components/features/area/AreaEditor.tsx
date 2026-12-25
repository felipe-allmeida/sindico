import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useRemoveArea, useReservations, useSaveArea } from '../../../api/queries'
import type { CommonArea } from '../../../api/types'
import { useAddress } from '../../../app/routing/address'
import { areaStatus, bodyOf, closedOn, draftOf, openBookings, scheduleComplete, type AreaDraft } from '../../../lib/areas'
import { todayISO } from '../../../lib/dates'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { DetailHeader } from '../../design-system/detail-header/DetailHeader'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Split } from '../../design-system/split/Split'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Tabs } from '../../design-system/tabs/Tabs'
import { AreaCover } from '../areas/AreaCover'
import { muted } from '../areas/look'
import { AreaBookingCards } from './AreaBookingCards'
import { AreaClosureCard } from './AreaClosureCard'
import { AreaDataCard } from './AreaDataCard'
import { AreaHoursCard } from './AreaHoursCard'
import { AreaPhotos, maxPhotos } from './AreaPhotos'
import { AreaPreview } from './AreaPreview'
import { RemoveArea } from './RemoveArea'
import Typography from '@mui/material/Typography'

/** The parts of what is registered about an area, as written in the address. */
export const areaTabs = ['data', 'hours', 'booking'] as const

type AreaEditorProps = {
  area: CommonArea
}

/**
 * What is registered about one area, in three tabs, with what the resident receives beside them.
 * @remarks The tabs share one form: Save, in any of them, stores everything typed, so moving between tabs loses nothing.
 * The tab is kept in the address.
 */
export function AreaEditor({ area }: AreaEditorProps): ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const address = useAddress()
  const tab = address.oneOf('tab', areaTabs, 'data')
  const [draft, setDraft] = useState<AreaDraft>(() => draftOf(area))
  const [missing, setMissing] = useState(false)
  const [incomplete, setIncomplete] = useState(false)
  const [done, setDone] = useDone()
  const save = useSaveArea()
  const remove = useRemoveArea()
  const reservations = useReservations()
  const change = (values: Partial<AreaDraft>) => setDraft((current) => ({ ...current, ...values }))
  const status = areaStatus(area)
  const bookings = openBookings(area.id, reservations.data ?? [], todayISO()).length

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nameless = draft.name.trim() === ''
    setMissing(nameless)
    // The name is on the first tab, so that is where the person is taken to see what is missing.
    if (nameless) return address.change({ tab: null })
    const unfinished = !scheduleComplete(draft.schedule)
    setIncomplete(unfinished)
    if (unfinished) return address.change({ tab: 'hours' })
    const saved = await save.mutateAsync({ id: area.id, body: bodyOf(draft) }).catch(() => null)
    if (saved) setDone(t('Saved'))
  }

  const closing = address.text('closing') === '1'
  const panel = (children: ReactNode, beside?: ReactNode, after?: ReactNode) => (
    <Box sx={{ pt: 2 }}>
      <Split aside={<AreaPreview draft={draft} closed={closedOn(area, todayISO())} cover={area.photos?.length ? <AreaCover area={area} still /> : undefined} />}>
        {children}
        {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{save.isPending ? t('Sending…') : t('Save')}</Button>
          {done && <Done>{done}</Done>}
          {beside && <Box sx={{ ml: 'auto' }}>{beside}</Box>}
        </Box>
        {after}
      </Split>
    </Box>
  )

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 1.5 }}>
        <DetailHeader back="/areas" backLabel={t('Back to common areas')} title={area.name}>
          {status && <Box><StatusTag tone={status.tone}>{status.text}</StatusTag></Box>}
        </DetailHeader>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {tab !== 'hours' && !area.closure && (
            <Button variant="outlined" color="inherit" fullWidth={false} onClick={() => address.change({ tab: 'hours', closing: '1', photos: null })}>{t('Close for a while')}</Button>
          )}
          {area.booking?.mode === 'Team' && <Button variant="outlined" to={`/reservations?area=${area.id}`}>{t('See bookings')}</Button>}
        </Box>
      </Box>
      {address.text('photos') === 'failed' && <ErrorNote>{t('The area was saved, but the photos were not sent. Add them again.')}</ErrorNote>}
      <Box component="form" onSubmit={submit} noValidate>
        <Tabs label={t('Parts of the area')} value={tab} onChange={(value) => address.change({ tab: value === 'data' ? null : value, photos: null, closing: null })} items={[
          {
            value: 'data', label: t('Data'), content: tab === 'data' && panel(
              <>
                <AreaDataCard draft={draft} onChange={change} missing={missing} />
                <Card title={t('Photos')} action={<Typography variant="caption" sx={muted}>{t('Up to {{count}}. The first one is the cover.', { count: maxPhotos })}</Typography>}>
                  <AreaPhotos area={area} writes />
                </Card>
                {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
              </>,
              <RemoveArea area={area} bookings={bookings} pending={remove.isPending} onRemove={() => remove.mutate(area.id, { onSuccess: () => navigate('/areas') })} />,
            ),
          },
          { value: 'hours', label: t('Hours'), content: tab === 'hours' && panel(
            <AreaHoursCard draft={draft} onChange={change} incomplete={incomplete} />, undefined,
            <AreaClosureCard area={area} open={closing} onOpen={(open) => address.change({ closing: open ? '1' : null })} />,
          ) },
          { value: 'booking', label: t('Booking'), content: tab === 'booking' && panel(<AreaBookingCards draft={draft} onChange={change} />) },
        ]} />
      </Box>
    </>
  )
}
