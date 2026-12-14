import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RadioGroup } from '../RadioGroup'

const cadences = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly', disabled: true },
]

describe('RadioGroup', () => {
  it('exposes a labeled group and supports keyboard selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<RadioGroup label="Frequency" name="frequency" options={cadences} defaultValue="daily" onChange={onChange} />)

    const group = screen.getByRole('radiogroup', { name: 'Frequency' })
    expect(group.closest('fieldset')).toHaveClass('MuiFormControl-fullWidth')
    const daily = within(group).getByRole('radio', { name: 'Daily' })
    const weekly = within(group).getByRole('radio', { name: 'Weekly' })
    expect(daily).toBeChecked()
    expect(within(group).getByRole('radio', { name: 'Monthly' })).toBeDisabled()
    await user.tab()
    expect(daily).toHaveFocus()
    await user.keyboard('{ArrowDown}')

    expect(weekly).toBeChecked()
    expect(daily).not.toBeChecked()
    expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.anything(), 'weekly')
  })

  it('requires a selection in a form and describes the error on the group', async () => {
    const user = userEvent.setup()
    render(<form aria-label="Preferences">
      <RadioGroup label="Frequency" name="frequency" options={cadences} required error helperText="Choose a frequency." />
    </form>)

    const group = screen.getByRole('radiogroup', { name: 'Frequency' })
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Preferences' })
    expect(group).toHaveAttribute('aria-required', 'true')
    expect(group).toBeInvalid()
    expect(group).toHaveAccessibleDescription('Choose a frequency.')
    expect(form).toBeInvalid()

    await user.click(within(group).getByRole('radio', { name: 'Daily' }))
    expect(new FormData(form).get('frequency')).toBe('daily')
    expect(form).toBeValid()
  })

  it('can disable every option', () => {
    render(<RadioGroup label="Frequency" options={cadences} disabled />)
    for (const option of screen.getAllByRole('radio')) expect(option).toBeDisabled()
  })
})
