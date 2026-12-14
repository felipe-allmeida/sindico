import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Accordion } from '../Accordion'

describe('Accordion', () => {
  it('toggles with the keyboard and links the heading button to its content', async () => {
    const user = userEvent.setup()
    render(<Accordion title="Pool hours" headingLevel="h2">Open daily at 8 a.m.</Accordion>)

    const heading = screen.getByRole('heading', { level: 2, name: 'Pool hours' })
    const button = within(heading).getByRole('button', { name: 'Pool hours' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.tab()
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')

    const panel = await screen.findByRole('region', { name: 'Pool hours' })
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(button).toHaveAttribute('aria-controls', panel.id)
    expect(panel).toHaveAttribute('aria-labelledby', button.id)
    expect(panel).toHaveTextContent('Open daily at 8 a.m.')
    await user.keyboard(' ')
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })
})
