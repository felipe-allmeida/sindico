import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Confirm, Done, useDone } from './ui'

describe('Confirm', () => {
  it('asks in the place of the button and acts only after the yes', async () => {
    const act = vi.fn()
    const user = userEvent.setup()
    render(<Confirm label="Remover" name="Remover Chaveiro" question="O assistente deixa de responder com ela." yes="Sim, remover" onConfirm={act} />)

    await user.click(screen.getByRole('button', { name: 'Remover Chaveiro' }))
    expect(act).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Remover Chaveiro' })).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Remover Chaveiro' })).toHaveTextContent('O assistente deixa de responder com ela.')
    expect(screen.getByRole('button', { name: 'Voltar' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    expect(act).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Remover Chaveiro' })).toBeInTheDocument()
  })

  it.each(['danger', 'link', 'icon'] as const)('goes back without acting, by the button and by Escape, as %s', async (as) => {
    const act = vi.fn()
    const user = userEvent.setup()
    render(<Confirm as={as} label="Remover" yes="Sim, remover" onConfirm={act} />)

    await user.click(screen.getByRole('button', { name: 'Remover' }))
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('button', { name: 'Remover' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Remover' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Remover' })).toHaveFocus()
    expect(act).not.toHaveBeenCalled()
  })

  it('does not ask while the action runs', () => {
    render(<Confirm label="Remover" yes="Sim, remover" pending onConfirm={() => {}} />)
    expect(screen.getByRole('button', { name: 'Remover' })).toBeDisabled()
  })
})

describe('useDone', () => {
  afterEach(() => vi.useRealTimers())

  function Saver() {
    const [done, setDone] = useDone(3000)
    return <><button type="button" onClick={() => setDone('Salvo')}>Salvar</button>{done && <Done>{done}</Done>}</>
  }

  it('says that it worked and leaves by itself', () => {
    vi.useFakeTimers()
    render(<Saver />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => screen.getByRole('button', { name: 'Salvar' }).click())
    expect(screen.getByRole('status')).toHaveTextContent('Salvo')
    act(() => { vi.advanceTimersByTime(2999) })
    expect(screen.getByRole('status')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1) })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
