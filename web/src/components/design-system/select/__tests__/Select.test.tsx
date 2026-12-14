import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Select } from '../Select'

const areas = [
  { value: 'terrace', label: 'Terrace' },
  { value: 'pool', label: 'Pool', disabled: true },
]

describe('Select', () => {
  it('shows a separate label above the combobox and focuses it when clicked', async () => {
    const user = userEvent.setup()
    render(<Select id="area" label="Common area" options={areas} />)

    const field = screen.getByRole('combobox', { name: 'Common area' })
    const label = screen.getByText('Common area')
    expect(field).toHaveAttribute('aria-labelledby', label.id)
    expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(label).not.toHaveClass('MuiInputLabel-root')

    await user.click(label)
    expect(field).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(await screen.findByRole('listbox', { name: 'Common area' })).toBeVisible()
  })

  it('defaults to small and accepts an explicit medium size', () => {
    const { rerender } = render(<Select label="Common area" options={areas} />)
    const field = () => screen.getByRole('combobox', { name: 'Common area' }).closest('.MuiInputBase-root')
    expect(field()).toHaveClass('MuiInputBase-sizeSmall')

    rerender(<Select label="Common area" options={areas} size="medium" />)
    expect(field()).not.toHaveClass('MuiInputBase-sizeSmall')
  })

  it('starts with no selection and submits the selected option value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<form aria-label="Reservation">
      <Select name="area" label="Common area" options={areas} onChange={onChange} />
    </form>)

    const field = screen.getByRole('combobox', { name: 'Common area' })
    expect(field.closest('.MuiTextField-root')).toHaveClass('MuiFormControl-fullWidth')
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Reservation' })
    expect(new FormData(form).get('area')).toBe('')

    await user.click(field)
    const listbox = screen.getByRole('listbox')
    expect(within(listbox).getByRole('option', { name: 'Pool' })).toHaveAttribute('aria-disabled', 'true')
    await user.click(within(listbox).getByRole('option', { name: 'Terrace' }))

    expect(field).toHaveTextContent('Terrace')
    expect(new FormData(form).get('area')).toBe('terrace')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('terrace')
  })

  it('supports a default value and a controlled value', () => {
    render(<>
      <Select label="Proposed area" options={areas} defaultValue="terrace" />
      <Select label="Assigned area" options={areas} value="pool" disabled fullWidth={false} />
    </>)

    expect(screen.getByRole('combobox', { name: /Proposed area/ })).toHaveTextContent('Terrace')
    const assigned = screen.getByRole('combobox', { name: /Assigned area/ })
    expect(assigned.closest('.MuiTextField-root')).not.toHaveClass('MuiFormControl-fullWidth')
    expect(assigned).toHaveTextContent('Pool')
    expect(assigned).toHaveAttribute('aria-disabled', 'true')
  })

  it('associates the validation message with the combobox', () => {
    render(<Select label="Common area" options={areas} required error helperText="Choose an area." />)

    const field = screen.getByRole('combobox', { name: 'Common area' })
    const description = screen.getByText('Choose an area.')
    expect(field).toBeRequired()
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Choose an area.')
    expect(field.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
