import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Pagination } from '../Pagination'

describe('Pagination', () => {
  it('marks the current page and selects the next page with the keyboard', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Pagination label="Notice pages" count={4} defaultPage={2} onChange={onChange} />)

    const navigation = screen.getByRole('navigation', { name: 'Notice pages' })
    expect(within(navigation).getByRole('button', { current: 'page' })).toHaveTextContent('2')
    within(navigation).getByRole('button', { name: /next page/i }).focus()
    await user.keyboard('{Enter}')

    expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.anything(), 3)
    expect(within(navigation).getByRole('button', { current: 'page' })).toHaveTextContent('3')
  })
})
