import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../../button/Button'
import { ButtonGroup } from '../ButtonGroup'

describe('ButtonGroup', () => {
  it('names the group and passes shared variant and width to keyboard-accessible buttons', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<ButtonGroup label="Document actions" variant="outlined" fullWidth>
      <Button onClick={onClick}>Preview</Button>
      <Button>Print</Button>
    </ButtonGroup>)

    const group = screen.getByRole('group', { name: 'Document actions' })
    const button = within(group).getByRole('button', { name: 'Preview' })
    expect(button).toHaveClass('MuiButton-outlined', 'MuiButton-fullWidth')
    await user.tab()
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
  })
})
