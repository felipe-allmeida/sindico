import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { SiteTheme } from '../theme/SiteTheme'
import { AuthLayout } from './AuthLayout'

/** The frame is always drawn inside the theme of the site, whose widths say when the photos become a band. */
const inTheme = (ui: ReactNode) => render(<SiteTheme>{ui}</SiteTheme>)

const tips = [{ where: 'Avisos', text: 'Um aviso chega no WhatsApp de cada morador.' }]

describe('AuthLayout', () => {
  it('holds the form between the name of the service, which leads to the landing page, and the footer, beside a tip', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    inTheme(<AuthLayout tips={tips}><h1>Entrar no painel</h1></AuthLayout>)

    expect(screen.getByRole('heading', { name: 'Entrar no painel' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pampa Devs Gestão Inteligente' })).toHaveAttribute('href', '/')
    expect(screen.getByText('Gestão Inteligente é um serviço da Pampa Devs.')).toBeInTheDocument()
    expect(screen.getByText('Dica')).toBeInTheDocument()
    expect(screen.getByText('em Avisos')).toBeInTheDocument()
    expect(screen.getByText(tips[0]!.text)).toBeInTheDocument()
  })

  it('shows the page of the address when it is given none', async () => {
    inTheme(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<AuthLayout tips={tips} />}>
            <Route path="/login" element={<p>A página de entrada</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText('A página de entrada')).toBeInTheDocument()
  })
})

describe('AuthLayout by width', () => {
  const two = [...tips, { where: 'Contas', text: 'Importe o extrato da administradora em Contas.' }]

  it('from a tablet up, the photos are a column, and the button to the next tip also brings the next photo', () => {
    const real = window.matchMedia
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({ ...real(query), matches: query.includes('min-width') }))
    inTheme(<AuthLayout tips={two}><p>formulário</p></AuthLayout>)
    expect(screen.getByTestId('condo-photos').children).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Próxima dica' }))
    // The photo that leaves, the one that enters and the next one, fetched ahead.
    expect(screen.getByTestId('condo-photos').children).toHaveLength(3)
  })

  it('on a phone, one photo is a band with the tip alone', () => {
    inTheme(<AuthLayout tips={two}><p>formulário</p></AuthLayout>)
    expect(screen.getByText('Dica')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Próxima dica' })).not.toBeInTheDocument()
  })
})
