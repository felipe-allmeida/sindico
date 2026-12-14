import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Link } from '../../link/Link'
import { AppBar } from '../AppBar'

describe('AppBar', () => {
  it('renders a named banner with keyboard-accessible content', async () => {
    const user = userEvent.setup()
    render(<AppBar label="Building portal" position="static">
      <Link href="/notices">Notices</Link>
    </AppBar>)

    const banner = screen.getByRole('banner', { name: 'Building portal' })
    const link = within(banner).getByRole('link', { name: 'Notices' })
    expect(banner).toHaveStyle({ position: 'static' })
    await user.tab()
    expect(link).toHaveFocus()
  })
})
