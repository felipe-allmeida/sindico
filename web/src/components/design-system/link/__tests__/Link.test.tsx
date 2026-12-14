import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Link } from '../Link'

describe('Link', () => {
  it('renders a keyboard-focusable anchor with the supplied destination', async () => {
    const user = userEvent.setup()
    render(<Link href="/notices" target="_blank" rel="noopener noreferrer">Building notices</Link>)

    const link = screen.getByRole('link', { name: 'Building notices' })
    expect(link).toHaveAttribute('href', '/notices')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    await user.tab()
    expect(link).toHaveFocus()
  })

  it('supports in-app navigation and keeps the whole block clickable', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<Link to="/notices" block><span>Building notices</span><p>One new notice</p></Link>} />
          <Route path="/notices" element={<h1>Building notices</h1>} />
        </Routes>
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Building notices One new notice' })
    expect(link).toHaveStyle({ display: 'block' })
    await user.click(screen.getByText('One new notice'))
    expect(screen.getByRole('heading', { name: 'Building notices' })).toBeVisible()
  })
})
