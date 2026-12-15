import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Skeleton } from './Skeleton'

describe('Skeleton', () => {
  it('draws the rows that are on their way and says so to a screen reader', () => {
    render(<Skeleton rows={3} label="Carregando chamados" />)
    const status = screen.getByRole('status', { name: 'Carregando chamados' })
    expect(status.children).toHaveLength(3)
  })
})
