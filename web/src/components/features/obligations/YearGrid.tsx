import { Fragment, useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Obligation } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { DayMark } from '../../design-system/day-mark/DayMark'
import { StepNav } from '../../design-system/step-nav/StepNav'
import { fullDate, shortMonth, todayISO } from '../../../lib/dates'
import { horizon, proofCount, slotsOf, yearGroups, yearRange, type Slot } from '../../../lib/deadlines'
import { recurrenceGroupLabel, slotLabel, slotStates } from '../../../lib/labels'
import { deadlinePath, SlotDetail } from './SlotDetail'

const months = Array.from({ length: 12 }, (_, index) => index + 1)

/** What tells one date of a deadline from another: the record, or the day it is due. */
const keyOf = (slot: Slot): string => slot.completion?.id ?? slot.date

type YearGridProps = {
  obligations: Obligation[]
  writes: boolean
  year: number
  onYear: (year: number) => void
}

/**
 * The deadlines of a year in a grid, for a wide screen: a line for each deadline, grouped by how often it repeats, and
 * a column for each month. Each mark is one time the deadline is met; touching it opens that date right under the line.
 */
export function YearGrid({ obligations, writes, year, onYear }: YearGridProps): ReactElement {
  const { t } = useTranslation()
  const today = todayISO()
  const [open, setOpen] = useState<{ id: string; key: string } | null>(null)
  const range = yearRange(obligations, today)
  const groups = yearGroups(obligations, year, today)
  const proofs = proofCount(obligations, year)
  const thisMonth = year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 0
  const monthSx = (month: number) => (month === thisMonth ? { bgcolor: 'primary.soft' } : {})

  /** Opens another date of the same deadline, moving the grid to its year. */
  function goTo(id: string, slot: Slot) {
    onYear(Number(slot.date.slice(0, 4)))
    setOpen({ id, key: keyOf(slot) })
  }

  return (
    <Card>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1, mb: 1.5 }}>
        <StepNav label={t('Year')} value={String(year)}
          previous={{ label: t('Previous year'), disabled: year <= range.first, onClick: () => { setOpen(null); onYear(year - 1) } }}
          next={{ label: t('Next year'), disabled: year >= range.last, onClick: () => { setOpen(null); onYear(year + 1) } }} />
        {proofs.total > 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('{{done}} of {{count}} records with the report', { done: proofs.withProof, count: proofs.total })}</Typography>}
        <Box component="ul" aria-label={t('Legend')} sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, m: 0, ml: 'auto', p: 0, listStyle: 'none' }}>
          {slotStates.map((state) => (
            <Typography key={state} component="li" variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
              <DayMark state={state} />{slotLabel(state)}
            </Typography>
          ))}
        </Box>
      </Box>

      <Box component="table" aria-label={t('Deadlines of {{year}}', { year })} sx={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse' }}>
        <Box component="thead">
          <Box component="tr">
            <Typography component="th" scope="col" variant="caption" sx={{ width: '27%', textAlign: 'left', fontWeight: 600, color: 'text.secondary', px: 0, py: 0.75 }}>{t('Deadline')}</Typography>
            {months.map((month) => (
              <Typography key={month} component="th" scope="col" variant="caption" aria-current={month === thisMonth ? 'date' : undefined}
                sx={{ textAlign: 'center', fontWeight: 600, color: 'text.secondary', px: 0, py: 0.75, ...monthSx(month) }}>
                {shortMonth(`${year}-${String(month).padStart(2, '0')}-01`)}
              </Typography>
            ))}
          </Box>
        </Box>
        <Box component="tbody">
          {groups.length === 0 && (
            <Box component="tr"><Typography component="td" colSpan={13} variant="body2" sx={{ color: 'text.secondary', px: 0, py: 2 }}>{t('No deadline in this year.')}</Typography></Box>
          )}
          {groups.map((group) => (
            <Fragment key={group.months}>
              <Box component="tr">
                <Typography component="th" scope="rowgroup" colSpan={13} variant="caption" sx={{ textAlign: 'left', fontWeight: 600, color: 'text.secondary', px: 0, pt: 2, pb: 0.5 }}>
                  {recurrenceGroupLabel(group.months)}
                </Typography>
              </Box>
              {group.rows.map(({ obligation, slots }) => {
                const all = slotsOf(obligation, horizon(today))
                const shown = open?.id === obligation.id ? all.find((slot) => keyOf(slot) === open.key) : undefined
                const at = shown ? all.indexOf(shown) : -1
                return (
                  <Fragment key={obligation.id}>
                    <Box component="tr" sx={{ borderTop: 1, borderColor: 'divider' }}>
                      <Box component="th" scope="row" sx={{ textAlign: 'left', py: 0.75, pl: 0, pr: 1 }}>
                        <Link component={RouterLink} to={deadlinePath(obligation.id)} title={obligation.title} variant="body2" underline="hover"
                          sx={{ display: 'block', fontWeight: 600, color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {obligation.title}
                        </Link>
                      </Box>
                      {slots.length === 0 ? (
                        <Typography component="td" colSpan={12} variant="body2" sx={{ color: 'text.secondary', px: 1, py: 0 }}>
                          {obligation.dueDate && t('Next deadline on {{date}}', { date: fullDate(obligation.dueDate) })}
                        </Typography>
                      ) : months.map((month) => (
                        <Box key={month} component="td" sx={{ textAlign: 'center', verticalAlign: 'middle', px: 0, py: 0.5, ...monthSx(month) }}>
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 0.5 }}>
                            {slots.filter((slot) => Number(slot.date.slice(5, 7)) === month).map((slot) => {
                              const isOpen = shown !== undefined && keyOf(shown) === keyOf(slot)
                              return (
                                <DayMark key={keyOf(slot)} state={slot.state} day={Number(slot.date.slice(8))} open={isOpen}
                                  label={`${obligation.title}, ${fullDate(slot.date)}: ${slotLabel(slot.state)}`}
                                  onClick={() => setOpen(isOpen ? null : { id: obligation.id, key: keyOf(slot) })} />
                              )
                            })}
                          </Box>
                        </Box>
                      ))}
                    </Box>
                    {shown && (
                      <Box component="tr">
                        <Box component="td" colSpan={13} sx={{ p: 0, pb: 1.5 }}>
                          <SlotDetail key={keyOf(shown)} obligation={obligation} slot={shown} writes={writes} onClose={() => setOpen(null)}
                            onStep={{
                              previous: at > 0 ? () => goTo(obligation.id, all[at - 1]!) : null,
                              next: at < all.length - 1 ? () => goTo(obligation.id, all[at + 1]!) : null,
                            }} />
                        </Box>
                      </Box>
                    )}
                  </Fragment>
                )
              })}
            </Fragment>
          ))}
        </Box>
      </Box>
    </Card>
  )
}
