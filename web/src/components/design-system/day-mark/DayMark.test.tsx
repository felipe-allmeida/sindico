import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DayMark } from './DayMark'

describe('DayMark', () => {
  it('is a button named by the whole date that says whether its day is open', async () => {
    const open = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<DayMark state="noProof" day={28} label="28/09/2026: done, report missing" onClick={open} />)

    const button = screen.getByRole('button', { name: '28/09/2026: done, report missing' })
    expect(button).toHaveTextContent('28')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(button)
    expect(open).toHaveBeenCalledOnce()

    rerender(<DayMark state="noProof" day={28} label="28/09/2026: done, report missing" open onClick={open} />)
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true')
  })

  it('gives each state a sign besides the colour', () => {
    const { container, rerender } = render(<DayMark state="done" day={8} onClick={() => {}} />)
    expect(container.querySelector('svg')).not.toBeNull()
    rerender(<DayMark state="overdue" day={17} onClick={() => {}} />)
    expect(screen.getByRole('button')).toHaveTextContent('!17')
    rerender(<DayMark state="next" day={28} onClick={() => {}} />)
    expect(screen.getByRole('button')).toHaveTextContent(/^28$/)
    expect(container.querySelector('svg')).toBeNull()
  })

  it('without a day is the sample of a legend, hidden from a screen reader unless named', () => {
    const { container, rerender } = render(<DayMark state="planned" />)
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<DayMark state="overdue" label="Overdue" />)
    expect(screen.getByRole('img', { name: 'Overdue' })).toBeInTheDocument()
  })
})
