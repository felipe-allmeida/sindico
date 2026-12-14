import { render, screen as view } from '@testing-library/react'
import { Suspense } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from '../ErrorBoundary'
import { screen } from '../screen'

describe('screen fetched when shown', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('shows the screen once its code arrives', async () => {
    const Page = screen(async () => ({ Page: () => <p>Chamados</p> }), 'Page')
    render(<Suspense fallback={<p>Carregando</p>}><Page /></Suspense>)

    expect(view.getByText('Carregando')).toBeInTheDocument()
    expect(await view.findByText('Chamados')).toBeInTheDocument()
  })

  it('reloads the page once when the code is gone after a deploy, and shows the error if it is still missing', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    const missing = () => Promise.reject(new Error('Failed to fetch dynamically imported module'))

    const First = screen(missing, 'Page')
    render(<Suspense fallback={<p>Carregando</p>}><First /></Suspense>)
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))

    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Second = screen(missing, 'Page')
    render(
      <ErrorBoundary fallback={() => <p>Erro</p>}>
        <Suspense fallback={<p>Carregando</p>}><Second /></Suspense>
      </ErrorBoundary>,
    )
    expect(await view.findByText('Erro')).toBeInTheDocument()
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
