import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'
import { ErrorBoundary } from '../ErrorBoundary'

const failing = vi.hoisted(() => ({ on: false }))

// The information screen stands for any screen that fails while drawing.
vi.mock('../../pages/building/InfoPage', () => ({
  InfoPage: () => {
    if (failing.on) throw new Error('broken screen')
    return <p>Informações do prédio</p>
  },
}))

beforeEach(() => {
  // React and the boundary report the failure on the console; the test checks what the person sees instead.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  failing.on = false
})

function Bomb({ on }: { on: boolean }) {
  if (on) throw new Error('broken')
  return <p>Tudo certo</p>
}

describe('a screen that fails to draw', () => {
  it('keeps the menu and the header, and offers to try again', async () => {
    failing.on = true
    signIn()
    fakeApi({ 'GET /me': me('Manager') })
    const user = userEvent.setup()
    renderAt('/info')

    expect(await screen.findByText('Não foi possível mostrar esta tela. O menu continua funcionando.')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Telas' })).toBeInTheDocument()
    expect(screen.getByText('Residencial Jacarandá')).toBeInTheDocument()

    failing.on = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(screen.getByText('Informações do prédio')).toBeInTheDocument()
  })

  it('is forgotten when the person goes to another screen', () => {
    const fallback = () => <p>Falhou</p>
    const { rerender } = render(<ErrorBoundary resetKey="/a" fallback={fallback}><Bomb on /></ErrorBoundary>)
    expect(screen.getByText('Falhou')).toBeInTheDocument()

    rerender(<ErrorBoundary resetKey="/a" fallback={fallback}><Bomb on={false} /></ErrorBoundary>)
    expect(screen.getByText('Falhou')).toBeInTheDocument()

    rerender(<ErrorBoundary resetKey="/b" fallback={fallback}><Bomb on={false} /></ErrorBoundary>)
    expect(screen.getByText('Tudo certo')).toBeInTheDocument()
  })
})
