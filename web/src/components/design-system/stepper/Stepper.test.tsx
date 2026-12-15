import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Stepper } from './Stepper'

describe('Stepper', () => {
  it('presents the supplied steps in a numbered list in order', () => {
    render(<Stepper steps={[
      { title: 'First conversation', text: 'Tell us about your building.' },
      { title: 'Proposal', text: 'Review the scope and the terms.' },
    ]} />)

    const list = screen.getByRole('list')
    expect(list.tagName).toBe('OL')
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => within(item).getByRole('heading').textContent)).toEqual(['First conversation', 'Proposal'])
    expect(within(items[1]!).getByText('2')).toHaveAttribute('aria-hidden', 'true')
    expect(within(items[1]!).getByText('Review the scope and the terms.')).toBeInTheDocument()
  })
})
