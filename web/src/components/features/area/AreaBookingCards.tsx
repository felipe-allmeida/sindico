import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { AreaBooking, AreaShift } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { Column } from '../../design-system/column/Column'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { RadioGroup } from '../../design-system/radio-group/RadioGroup'
import { Row } from '../../design-system/row/Row'
import { Segmented } from '../../design-system/segmented/Segmented'
import { Textarea } from '../../design-system/textarea/Textarea'
import { muted, smallLink } from '../areas/look'
import type { AreaTabProps } from './AreaDataCard'

const emptyShift: AreaShift = { name: '', start: '', end: '' }
/** How many shifts an area takes, as the API enforces. */
const maxShifts = 4

/**
 * How the area is booked: not at all, here with the team, or somewhere else. Only the fields of the chosen way are
 * shown, each group in its own card.
 */
export function AreaBookingCards({ draft, onChange }: AreaTabProps): ReactElement {
  const { t } = useTranslation()
  const shifts = draft.shifts
  const setShift = (index: number, change: Partial<AreaShift>) => onChange({ shifts: shifts.map((s, i) => (i === index ? { ...s, ...change } : s)) })

  return (
    <>
      <Card>
        <Stack sx={{ gap: 2 }}>
          <RadioGroup name="area-booking" label={t('Does it have to be booked?')} value={draft.mode} onChange={(_, value) => onChange({ mode: value as AreaBooking['mode'] })}
            options={[
              { value: 'None', label: t('No: people just arrive and use it') },
              { value: 'Team', label: t('Booked here: on the panel or on WhatsApp') },
              { value: 'Elsewhere', label: t('Booked somewhere else: on the site of the administration company, for example') },
            ]} />
          {draft.mode === 'Team' && (
            <Stack sx={{ gap: 0.5 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('Each booking takes')}</Typography>
              <Box sx={{ display: 'flex' }}>
                <Segmented label={t('Each booking takes')} value={draft.period} onChange={(period) => onChange({ period })}
                  options={[{ value: 'Day', label: t('The whole day') }, { value: 'Shift', label: t('One shift') }]} />
              </Box>
            </Stack>
          )}
          {draft.mode === 'Team' && draft.period === 'Shift' && (
            <Stack sx={{ gap: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('Shifts')}</Typography>
              {shifts.map((shift, index) => (
                <Row key={index} spacing={1} alignItems="center">
                  <Column sm={4}>
                    <Input maxLength={30} placeholder={t('Night')} aria-label={t('Name of shift {{number}}', { number: index + 1 })}
                      value={shift.name} onChange={(e) => setShift(index, { name: e.target.value })} />
                  </Column>
                  <Column xs={6} sm={3}>
                    <Input type="time" aria-label={t('Start of shift {{number}}', { number: index + 1 })}
                      value={shift.start} onChange={(e) => setShift(index, { start: e.target.value })} />
                  </Column>
                  <Column xs={6} sm={3}>
                    <Input type="time" aria-label={t('End of shift {{number}}', { number: index + 1 })}
                      value={shift.end} onChange={(e) => setShift(index, { end: e.target.value })} />
                  </Column>
                  <Column sm={2}>
                    <Link component="button" type="button" variant="body2" disabled={shifts.length === 1} onClick={() => onChange({ shifts: shifts.filter((_, i) => i !== index) })}
                      aria-label={t('Remove shift {{number}}', { number: index + 1 })}
                      sx={{ ...smallLink, ...muted, '&:disabled': { opacity: 0.4, cursor: 'default' } }}>
                      {t('Remove')}
                    </Link>
                  </Column>
                </Row>
              ))}
              {shifts.length < maxShifts && (
                <Link component="button" type="button" variant="body2" onClick={() => onChange({ shifts: [...shifts, emptyShift] })} sx={{ ...smallLink, fontWeight: 600 }}>
                  {t('Add shift')}
                </Link>
              )}
            </Stack>
          )}
        </Stack>
      </Card>

      {draft.mode === 'Team' && (
        <Card title={t('Booking rules')}>
          <Stack sx={{ gap: 2 }}>
            <div>
              <Checkbox label={t('The management team confirms each booking')} checked={draft.needsApproval} onChange={(_, checked) => onChange({ needsApproval: checked })} />
              <Typography variant="caption" component="p" sx={muted}>{t('Turned off, who asks first gets the day.')}</Typography>
            </div>
            <Row spacing={2}>
              <Column sm={6}>
                <Field label={t('Bookings per person in a month')} htmlFor="area-limit" hint={t('Optional. Leave empty for no limit.')}>
                  <Input id="area-limit" inputMode="numeric" maxLength={2} value={draft.maxPerMonth} onChange={(e) => onChange({ maxPerMonth: e.target.value.replace(/\D/g, '') })} />
                </Field>
              </Column>
            </Row>
          </Stack>
        </Card>
      )}

      {draft.mode !== 'None' && (
        <Card>
          <Stack sx={{ gap: 2 }}>
            {draft.mode === 'Elsewhere' && (
              <Field label={t('Address of the booking')} htmlFor="area-link" hint={t('The page where the resident books, such as the portal of the administration company.')}>
                <Input id="area-link" type="url" maxLength={300} placeholder="https://" value={draft.link} onChange={(e) => onChange({ link: e.target.value })} />
              </Field>
            )}
            <Field label={t('What else the resident has to know (optional)')} htmlFor="area-notes" hint={t('Where to get the key, for example.')}>
              <Textarea id="area-notes" rows={2} maxLength={500} value={draft.notes} onChange={(e) => onChange({ notes: e.target.value })} />
            </Field>
          </Stack>
        </Card>
      )}
    </>
  )
}
