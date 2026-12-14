import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorFallback } from './ErrorFallback'

describe('ErrorFallback', () => {
  it('on a screen, says the menu still works and draws the screen again', async () => {
    const recover = vi.fn()
    render(<ErrorFallback scope="page" onRecover={recover} />)

    expect(screen.getByText('Não foi possível mostrar esta tela. O menu continua funcionando.')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(recover).toHaveBeenCalledTimes(1)
  })

  it('for the whole site, offers to reload the page', () => {
    render(<ErrorFallback scope="site" onRecover={() => {}} />)

    expect(screen.getByText('Algo deu errado. Tente de novo.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recarregar a página' })).toBeInTheDocument()
  })
})
