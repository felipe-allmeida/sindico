import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { deadline, deadlines } from '../../test/deadlines'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

describe('adding a deadline', () => {
  it('the team adds a deadline of its own, with the days of notice, and goes back to the deadlines', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines([]),
      'POST /building/obligations': () => ({ status: 201, body: deadline() }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Adicionar prazo' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos prazos' })).toHaveAttribute('href', '/commitments')
    expect(screen.getByRole('link', { name: 'catálogo' })).toHaveAttribute('href', '/obligations/catalog')
    await user.click(screen.getByRole('button', { name: 'Salvar obrigação' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Informe a data.')).toBeInTheDocument()
    expect(screen.getByLabelText('Avisar quantos dias antes')).toHaveValue(30)

    await user.type(screen.getByLabelText('O que precisa ser feito'), 'Alvará dos bombeiros')
    await choose(user, 'Categoria', 'Alvarás e licenças')
    await user.type(screen.getByLabelText('Vencimento'), '2027-03-15')
    await choose(user, 'Repetição', 'A cada 3 anos')
    await user.clear(screen.getByLabelText('Avisar quantos dias antes'))
    await user.type(screen.getByLabelText('Avisar quantos dias antes'), '181')
    await user.click(screen.getByRole('button', { name: 'Salvar obrigação' }))
    expect(await screen.findByText('A antecedência é um número de dias de 0 a 180.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.clear(screen.getByLabelText('Avisar quantos dias antes'))
    await user.type(screen.getByLabelText('Avisar quantos dias antes'), '60')
    await user.click(screen.getByRole('button', { name: 'Salvar obrigação' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body)
      .toEqual({ title: 'Alvará dos bombeiros', category: 'License', dueDate: '2027-03-15', recurrenceMonths: 36, notes: '', leadDays: 60 }))
    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('leaves without saving, and a resident never gets the form', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines([]) })
    const user = userEvent.setup()
    const { unmount } = renderAt('/commitments/deadlines/new')
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toBeInTheDocument()
    unmount()

    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines([]) })
    renderAt('/commitments/deadlines/new')
    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('O que precisa ser feito')).not.toBeInTheDocument()
  })
})
