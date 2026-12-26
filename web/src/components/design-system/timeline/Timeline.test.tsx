import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Timeline } from './Timeline'

describe('Timeline', () => {
  it('lists what happened in the order given, each with who and when', () => {
    render(<Timeline label="Andamento" items={[
      { id: 'a', title: 'Aberto', detail: 'Bruno Reis · ontem às 13:05' },
      { id: 'b', title: 'Encerrado' },
    ]} />)

    const items = within(screen.getByRole('list', { name: 'Andamento' })).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['AbertoBruno Reis · ontem às 13:05', 'Encerrado'])
  })
})
