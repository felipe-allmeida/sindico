import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { DayHours } from '../../../lib/weekHours'
import { WeekHours } from './WeekHours'

const week: DayHours[] = [{ day: 'Monday', opens: '09:00', closes: '22:00' }]

describe('WeekHours', () => {
  it('names the group, shows a switch for each day and the times only of the days that open', () => {
    render(<WeekHours label="Dias e horários" closedLabel="Fechada" value={week} onChange={() => {}} />)

    const group = within(screen.getByRole('group', { name: 'Dias e horários' }))
    expect(group.getAllByRole('switch')).toHaveLength(7)
    expect(group.getByRole('switch', { name: 'Segunda' })).toBeChecked()
    expect(group.getByRole('switch', { name: 'Domingo' })).not.toBeChecked()
    expect(group.getByLabelText('Abre às, Segunda')).toHaveValue('09:00')
    expect(group.getByLabelText('Fecha às, Segunda')).toHaveValue('22:00')
    expect(group.queryByLabelText('Abre às, Domingo')).not.toBeInTheDocument()
    expect(group.getAllByText('Fechada')).toHaveLength(6)
  })

  it('tells the days with the one turned on or off, and with the time changed', async () => {
    const change = vi.fn()
    const user = userEvent.setup()
    render(<WeekHours label="Dias e horários" closedLabel="Fechada" value={week} onChange={change} />)

    await user.click(screen.getByRole('switch', { name: 'Terça' }))
    expect(change).toHaveBeenLastCalledWith([...week, { day: 'Tuesday', opens: '09:00', closes: '22:00' }])
    await user.click(screen.getByRole('switch', { name: 'Segunda' }))
    expect(change).toHaveBeenLastCalledWith([])
    await user.clear(screen.getByLabelText('Abre às, Segunda'))
    expect(change).toHaveBeenLastCalledWith([{ day: 'Monday', opens: '', closes: '22:00' }])
  })
})
