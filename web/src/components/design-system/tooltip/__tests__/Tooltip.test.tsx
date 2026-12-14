import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Button } from '../../button/Button'
import { Tooltip } from '../Tooltip'

describe('Tooltip', () => {
  it('describes a focused button and closes on Escape', async () => {
    const user = userEvent.setup()
    render(<Tooltip title="Download a PDF copy."><Button>Download</Button></Tooltip>)

    const button = screen.getByRole('button', { name: 'Download' })
    await user.tab()
    expect(button).toHaveFocus()
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Download a PDF copy.')
    expect(button).toHaveAccessibleName('Download')
    expect(button).toHaveAccessibleDescription('Download a PDF copy.')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
    expect(button).toHaveFocus()
  })
})
