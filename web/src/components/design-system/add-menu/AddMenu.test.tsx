import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { AddMenu } from './AddMenu'

const items = [
  { label: 'One unit', detail: 'Tower and number.', to: '/units/new' },
  { label: 'Several at once', detail: 'From the first to the last.', to: '/units/new/range' },
]

describe('AddMenu', () => {
  it('is one button that opens the ways, each with its line, and a way leads to its screen', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/units']}>
        <Routes>
          <Route path="/units" element={<AddMenu label="Add units" items={items} />} />
          <Route path="/units/new/range" element={<p>The range</p>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.queryByText('One unit')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add units' }))
    expect(screen.getByText('Tower and number.')).toBeInTheDocument()

    await user.click(screen.getByText('Several at once'))
    expect(screen.getByText('The range')).toBeInTheDocument()
  })
})
