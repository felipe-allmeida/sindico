import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import MuiDrawer from '@mui/material/Drawer'
import Popover from '@mui/material/Popover'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useId, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { fullDate } from '../../../lib/dates'
import { Button } from '../button/Button'
import { Field } from '../field/Field'
import { Icon } from '../icon/Icon'
import { Input } from '../input/Input'
import { Segmented } from '../segmented/Segmented'

/** The value of the period a person sets by hand, with a first and a last day. */
export const customPeriod = 'custom'

/** The first and the last day of a period set by hand, as YYYY-MM-DD. */
export type PeriodRange = { from: string; to: string }

export type PeriodOption<T extends string> = {
  value: T
  label: string
  /** The days the period covers, such as "1 to 23 December", under its name on a phone. */
  detail?: string
}

export type PeriodFilterProps<T extends string> = {
  /** The ready periods, in the order a person reads them. */
  options: PeriodOption<T>[]
  /** The period chosen: one of the ready ones, or `customPeriod` with its `range`. */
  value: T | typeof customPeriod
  /** The days of the period set by hand; `null` while none was set. */
  range: PeriodRange | null
  onChange: (value: T) => void
  onRange: (range: PeriodRange) => void
}

const day = /^\d{4}-\d{2}-\d{2}$/

/** Whether a text is a day that exists, as YYYY-MM-DD. */
const isDay = (text: string | null): text is string => text !== null && day.test(text) && !Number.isNaN(Date.parse(`${text}T12:00:00Z`))

/**
 * The period of a screen kept in its address (`period`, and `from` and `to` when set by hand), so it survives a
 * reload, the way back from another screen and a link sent to someone. An address with a period that does not exist
 * shows the `fallback`, which is also the one the address leaves out.
 */
export function usePeriod<T extends string>(values: readonly T[], fallback: T): Pick<PeriodFilterProps<T>, 'value' | 'range' | 'onChange' | 'onRange'> {
  const [params, setParams] = useSearchParams()
  const written = params.get('period')
  const from = params.get('from')
  const to = params.get('to')
  const range = isDay(from) && isDay(to) && from <= to ? { from, to } : null
  const value = written === customPeriod && range ? customPeriod : values.find((option) => option === written) ?? fallback

  const write = (period: string | null, next: PeriodRange | null) => setParams((current) => {
    const address = new URLSearchParams(current)
    for (const [name, text] of [['period', period], ['from', next?.from ?? null], ['to', next?.to ?? null]] as const) {
      if (text === null) address.delete(name)
      else address.set(name, text)
    }
    return address
  }, { replace: true })

  return {
    value,
    range: value === customPeriod ? range : null,
    onChange: (period) => write(period === fallback ? null : period, null),
    onRange: (next) => write(customPeriod, next),
  }
}

type RangeFormProps = {
  range: PeriodRange | null
  onApply: (range: PeriodRange) => void
}

/** The first and the last day of a period set by hand; it is used only when the two are set and in order. */
function RangeForm({ range, onApply }: RangeFormProps): ReactElement {
  const { t } = useTranslation()
  const id = useId()
  const [from, setFrom] = useState(range?.from ?? '')
  const [to, setTo] = useState(range?.to ?? '')
  const backwards = isDay(from) && isDay(to) && from > to

  return (
    <Stack component="form" spacing={1.5} noValidate onSubmit={(event) => { event.preventDefault(); if (isDay(from) && isDay(to) && !backwards) onApply({ from, to }) }}>
      <Field label={t('From')} htmlFor={`${id}-from`}>
        <Input id={`${id}-from`} type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
      </Field>
      <Field label={t('To')} htmlFor={`${id}-to`} error={backwards ? t('The last day comes before the first.') : undefined}>
        <Input id={`${id}-to`} type="date" value={to} min={from || undefined} aria-invalid={backwards} aria-describedby={backwards ? `${id}-to-error` : undefined} onChange={(event) => setTo(event.target.value)} />
      </Field>
      <Box><Button type="submit" disabled={!isDay(from) || !isDay(to) || backwards}>{t('Apply')}</Button></Box>
    </Stack>
  )
}

/**
 * The period a screen adds up: a few ready ones and one set by hand. On a wide screen the ready periods are buttons
 * side by side, with the one set by hand in a box that opens under its button; on a phone a single button opens the
 * choices from the bottom of the screen. The choice goes in the address of the page with `usePeriod`.
 */
export function PeriodFilter<T extends string>({ options, value, range, onChange, onRange }: PeriodFilterProps<T>): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [sheet, setSheet] = useState(false)
  const [setting, setSetting] = useState(false)
  const panel = useId()
  const custom = value === customPeriod
  const days = custom && range ? t('{{from}} to {{to}}', { from: fullDate(range.from), to: fullDate(range.to) }) : null
  const chosen = days ?? options.find((option) => option.value === value)?.label ?? ''

  if (wide) {
    const apply = (next: PeriodRange) => { setAnchor(null); onRange(next) }
    return (
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 'none', minWidth: 0, maxWidth: '100%' }}>
          <Segmented label={t('Period')} options={options} value={value as T} onChange={onChange} />
        </Box>
        <ButtonBase type="button" aria-pressed={custom} aria-haspopup="dialog" aria-expanded={anchor !== null} aria-controls={anchor ? panel : undefined}
          onClick={(event) => setAnchor(event.currentTarget)} sx={{
            minHeight: 38, px: 1.5, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', whiteSpace: 'nowrap',
            typography: 'caption', fontWeight: 600, color: 'text.secondary',
            '&:hover': { color: 'text.primary' },
            '&[aria-pressed="true"]': { bgcolor: 'primary.main', borderColor: 'primary.main', color: 'primary.contrastText' },
          }}>
          {days ?? t('Custom')}
        </ButtonBase>
        <Popover id={panel} open={anchor !== null} anchorEl={anchor} onClose={() => setAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
          slotProps={{ paper: { elevation: 0, role: 'dialog', 'aria-label': t('Choose the dates'), sx: { width: 300, maxWidth: 'calc(100vw - 32px)', mt: 0.5, p: 2, borderRadius: 1.5, border: 1, borderColor: 'divider' } } }}>
          <RangeForm range={range} onApply={apply} />
        </Popover>
      </Box>
    )
  }

  const close = () => { setSheet(false); setSetting(false) }
  const choice = {
    width: '100%', minHeight: 54, px: 1.25, py: 0.75, gap: 1.5, justifyContent: 'space-between', borderRadius: 1.5, textAlign: 'left', color: 'text.primary',
    '&:hover': { bgcolor: 'primary.soft' },
  } as const
  const lines = (name: string, detail: string | undefined, on: boolean) => (
    <>
      <Box component="span" sx={{ minWidth: 0 }}>
        <Typography component="span" sx={{ display: 'block', fontWeight: 600 }}>{name}</Typography>
        {detail && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{detail}</Typography>}
      </Box>
      {on && <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'primary.main' }}><Icon name="Check" size={20} /></Box>}
    </>
  )

  return (
    <>
      <ButtonBase type="button" aria-haspopup="dialog" aria-expanded={sheet} aria-label={t('Period: {{period}}', { period: chosen })} onClick={() => setSheet(true)} sx={{
        alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, pl: 1.5, pr: 1.25, gap: 0.75, border: 1, borderColor: sheet ? 'primary.main' : 'divider', borderRadius: 999,
        bgcolor: 'background.paper', typography: 'body2', fontWeight: 600, color: 'text.primary',
      }}>
        <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'text.secondary' }}><Icon name="Calendar" size={18} /></Box>
        <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{custom ? t('Custom') : chosen}</Box>
        <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'text.secondary', transform: 'rotate(90deg)' }}><Icon name="Chevron" size={18} /></Box>
      </ButtonBase>
      <MuiDrawer anchor="bottom" open={sheet} onClose={close}
        slotProps={{ paper: { elevation: 0, role: 'dialog', 'aria-modal': true, 'aria-label': t('Choose the period'), sx: { maxHeight: '88%', px: 1.25, pt: 1, pb: 2.5, borderTop: 1, borderColor: 'divider', borderTopLeftRadius: 16, borderTopRightRadius: 16 } } }}>
        <Box aria-hidden sx={{ width: 36, height: 4, mx: 'auto', mb: 1.25, borderRadius: 999, bgcolor: 'divider' }} />
        <Typography variant="title" component="h2" sx={{ px: 1.25, pb: 0.75 }}>{t('Period')}</Typography>
        {options.map((option) => (
          <ButtonBase key={option.value} type="button" aria-pressed={!setting && option.value === value} onClick={() => { close(); onChange(option.value) }} sx={choice}>
            {lines(option.label, option.detail, !setting && option.value === value)}
          </ButtonBase>
        ))}
        <ButtonBase type="button" aria-pressed={setting || custom} aria-expanded={setting} onClick={() => setSetting(!setting)} sx={choice}>
          {lines(t('Custom'), days ?? t('Choose the dates'), setting || custom)}
        </ButtonBase>
        {setting && <Box sx={{ px: 1.25, pt: 1 }}><RangeForm range={range} onApply={(next) => { close(); onRange(next) }} /></Box>}
      </MuiDrawer>
    </>
  )
}
