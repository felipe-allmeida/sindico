import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { building, deadline, deadlines, freezeToday } from '../../test/deadlines'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

beforeEach(freezeToday)
afterEach(() => { vi.useRealTimers() })

const hoses = () => building().filter((o) => o.id === 'p1')

describe('the deadlines without a date, on a screen of their own', () => {
  it('lists only what has no date, with how to date each one', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments/deadlines/dates')

    expect(await screen.findByRole('heading', { level: 1, name: 'Informar datas' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos prazos' })).toHaveAttribute('href', '/commitments')
    const list = await screen.findByRole('list', { name: 'Prazos a informar' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
    expect(within(list).getByText('Inspeção das mangueiras de incêndio')).toBeInTheDocument()
    expect(within(list).getByText('ABNT NBR 12779')).toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Informar a última vez' })).toBeInTheDocument()
    expect(screen.queryByText('Manutenção dos elevadores')).not.toBeInTheDocument()
  })

  it('one never done gets the date it must be done by', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(hoses()),
      'PUT /building/obligations/p1/due-date': () => ({ body: deadline({ id: 'p1', dueDate: '2027-04-30', state: 'Ok' }) }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    await user.click(await screen.findByRole('button', { name: 'Nunca foi feito' }))
    await user.click(screen.getByRole('button', { name: 'Salvar data' }))
    expect(await screen.findByText('Informe a data.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Deve ser feito até'), '2027-04-30')
    await user.click(screen.getByRole('button', { name: 'Salvar data' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ dueDate: '2027-04-30' }))
  })

  it('one done before gets the day it was last done, with no company asked', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(hoses()),
      'PUT /building/obligations/p1/completion': () => ({ body: deadline({ id: 'p1', state: 'Ok' }) }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    await user.click(await screen.findByRole('button', { name: 'Informar a última vez' }))
    await user.clear(screen.getByLabelText('Quando foi feito da última vez'))
    await user.type(screen.getByLabelText('Quando foi feito da última vez'), '2026-04-28')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: '2026-04-28', note: '', documentId: null }))
  })

  it('one that does not apply to the building is closed with the reason, without a date', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(hoses()),
      'PUT /building/obligations/p1/cancel': () => ({ body: deadline({ id: 'p1', state: 'Closed', cancelReason: 'Feita pela administradora.' }) }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    await user.click(await screen.findByRole('button', { name: 'Não se aplica mais' }))
    await user.type(screen.getByLabelText('Por que esta obrigação não se aplica mais'), 'Feita pela administradora.')
    await user.click(screen.getByRole('button', { name: 'Encerrar obrigação' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ reason: 'Feita pela administradora.' }))
  })

  it('says when every deadline has its date, and sends a resident back to the deadlines', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines([deadline()]) })
    const { unmount } = renderAt('/commitments/deadlines/dates')
    expect(await screen.findByText('Todos os prazos têm data.')).toBeInTheDocument()
    unmount()

    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments/deadlines/dates')
    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Informar a última vez' })).not.toBeInTheDocument()
  })
})
