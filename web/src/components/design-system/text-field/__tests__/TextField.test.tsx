import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TextField } from '../TextField'

describe('TextField', () => {
  it('keeps the visible label above the input and the validation message below it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<TextField id="email" label="Email" required error helperText="Email is required." onChange={onChange} />)

    const field = screen.getByRole('textbox', { name: 'Email' })
    const label = screen.getByText('Email', { selector: 'label' })
    const description = screen.getByText('Email is required.')
    expect(label).toHaveAttribute('for', 'email')
    expect(label.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(field).toBeRequired()
    expect(field).toBeInvalid()
    expect(field).toHaveAccessibleDescription('Email is required.')
    await user.click(label)
    expect(field).toHaveFocus()
    await user.keyboard('a')
    expect(field).toHaveValue('a')
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('announces a new error through the existing live region and keeps descriptions distinct', () => {
    const { rerender, container } = render(<>
      <TextField label="Email" />
      <TextField label="Name" helperText="Use your full name." />
    </>)

    const email = screen.getByRole('textbox', { name: 'Email' })
    const name = screen.getByRole('textbox', { name: 'Name' })
    const liveRegion = container.querySelector('[aria-live="polite"]')
    expect(liveRegion).toBeEmptyDOMElement()
    expect(email).not.toHaveAttribute('aria-describedby')
    expect(email.id).not.toBe(name.id)

    rerender(<>
      <TextField label="Email" error helperText="Enter a valid email address." />
      <TextField label="Name" helperText="Use your full name." />
    </>)

    expect(screen.getByText('Enter a valid email address.')).toBe(liveRegion)
    expect(email).toHaveAccessibleDescription('Enter a valid email address.')
    expect(name).toHaveAccessibleDescription('Use your full name.')
  })

  it('defaults to small and full width and accepts an explicit width opt-out', () => {
    render(<><TextField label="Full width" /><TextField label="Intrinsic width" fullWidth={false} /></>)

    const fullWidth = screen.getByRole('textbox', { name: 'Full width' })
    const intrinsicWidth = screen.getByRole('textbox', { name: 'Intrinsic width' })
    expect(fullWidth.closest('.MuiInputBase-root')).toHaveClass('MuiInputBase-sizeSmall')
    expect(fullWidth.closest('.MuiTextField-root')).toHaveClass('MuiFormControl-fullWidth')
    expect(intrinsicWidth.closest('.MuiTextField-root')).not.toHaveClass('MuiFormControl-fullWidth')
  })

  it('accepts multiline input and a disabled value', async () => {
    const user = userEvent.setup()
    render(<>
      <TextField label="Description" multiline minRows={2} helperText="Describe your request." />
      <TextField label="Contact email" disabled value="resident@example.test" />
    </>)

    const description = screen.getByRole('textbox', { name: 'Description' })
    expect(description).toHaveAccessibleDescription('Describe your request.')
    await user.type(description, 'First line{Enter}Second line')
    expect(description).toHaveValue('First line\nSecond line')
    const contact = screen.getByRole('textbox', { name: 'Contact email' })
    expect(contact).toBeDisabled()
    expect(contact).toHaveValue('resident@example.test')
  })
})
