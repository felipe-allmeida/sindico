import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Label } from '../Label'

describe('Label', () => {
  it('labels its control and renders the associated helper text', async () => {
    const user = userEvent.setup()
    render(<Label htmlFor="unit-number" label="Unit number" helperText="Enter the number shown on your door."
      helperTextId="unit-number-help"
    >
      <input id="unit-number" aria-describedby="unit-number-help" />
    </Label>)

    const input = screen.getByRole('textbox', { name: 'Unit number' })
    expect(input).toHaveAccessibleDescription('Enter the number shown on your door.')
    await user.click(screen.getByText('Unit number', { selector: 'label' }))
    expect(input).toHaveFocus()
  })
})
