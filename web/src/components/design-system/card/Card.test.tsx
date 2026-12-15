import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../button/Button'
import { Card } from './Card'

describe('Card', () => {
  it('uses the outlined variant by default and accepts an explicit variant', () => {
    const { container, rerender } = render(<Card>Elevator inspection on Friday.</Card>)
    expect(container.firstElementChild).toHaveClass('MuiPaper-outlined')

    rerender(<Card variant="elevation">Elevator inspection on Friday.</Card>)
    expect(container.firstElementChild).toHaveClass('MuiPaper-elevation')
  })

  it('top-aligns the single-line text action beside the heading and supports keyboard activation', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Card title="Annual elevator maintenance notice" action={{ label: 'View full notice', onClick }}>
      Elevator inspection on Friday.
    </Card>)

    const heading = screen.getByRole('heading', { name: 'Annual elevator maintenance notice' })
    const header = heading.closest('.MuiCardHeader-root') as HTMLElement
    const action = within(header).getByRole('button', { name: 'View full notice' })
    expect(action).not.toHaveClass('MuiButton-fullWidth')
    expect(header).toHaveStyle({ display: 'flex', justifyContent: 'space-between' })
    expect(action).toHaveClass('MuiButton-text')
    expect(action).toHaveStyle({ textTransform: 'none' })
    expect(action.parentElement).toHaveStyle({ alignSelf: 'flex-start', whiteSpace: 'nowrap' })

    await user.tab()
    expect(action).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('renders a semantic heading, content, and actions', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<Card title="Maintenance" headingLevel="h3" actions={<Button onClick={onClick}>View notice</Button>}>
      Elevator inspection on Friday.
    </Card>)

    expect(screen.getByRole('heading', { level: 3, name: 'Maintenance' })).toBeInTheDocument()
    expect(screen.getByText('Elevator inspection on Friday.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'View notice' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('navigates with a text-style link when the header action has a destination', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<Card title="Maintenance" action={{ label: 'View notices', to: '/notices' }}>New inspection</Card>} />
          <Route path="/notices" element={<h1>Building notices</h1>} />
        </Routes>
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'View notices' })
    expect(link).toHaveAttribute('href', '/notices')
    expect(link).toHaveClass('MuiButton-text')
    await user.tab()
    expect(link).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Building notices' })).toBeVisible()
  })

  it('draws a line under the name only when asked', () => {
    const { rerender } = render(<Card title="Maintenance">Elevator inspection on Friday.</Card>)
    const header = () => screen.getByRole('heading', { name: 'Maintenance' }).closest('.MuiCardHeader-root') as HTMLElement
    expect(header()).not.toHaveStyle({ borderBottomStyle: 'solid' })

    rerender(<Card title="Maintenance" divider>Elevator inspection on Friday.</Card>)
    expect(header()).toHaveStyle({ borderBottomStyle: 'solid', borderBottomWidth: '1px' })
  })

  it('supports content by itself', () => {
    render(<Card>Elevator inspection on Friday.</Card>)
    expect(screen.getByText('Elevator inspection on Friday.')).toBeVisible()
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
