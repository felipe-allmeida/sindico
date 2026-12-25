import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { Filters } from './Filters'

const wide = window.matchMedia
const onPhone = () => { window.matchMedia = (query: string) => ({ ...wide(query), matches: true }) }
afterEach(() => { window.matchMedia = wide })

const sample = (active: number) => (
  <Filters label="Filters" active={active} result="See 56 records"><label>Period<input /></label></Filters>
)

describe('Filters', () => {
  it('sits in a row on a wide screen, with no button and no sheet', () => {
    render(sample(1))
    expect(within(screen.getByRole('group', { name: 'Filters' })).getByLabelText('Period')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Filters/ })).not.toBeInTheDocument()
  })

  it('opens in a sheet on a phone, and the button at the foot says the results and closes it', async () => {
    onPhone()
    const user = userEvent.setup()
    render(sample(0))

    expect(screen.queryByLabelText('Period')).not.toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Filters' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(button)

    const sheet = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(sheet).getByLabelText('Period')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'See 56 records' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows on the button how many filters are on', () => {
    onPhone()
    render(sample(2))
    expect(screen.getByRole('button', { name: 'Filters 2' })).toBeInTheDocument()
  })
})
