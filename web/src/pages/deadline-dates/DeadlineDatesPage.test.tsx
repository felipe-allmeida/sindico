import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Obligation } from '../../api/types'
import { building, deadline, deadlines, freezeToday } from '../../test/deadlines'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

beforeEach(freezeToday)
afterEach(() => { vi.useRealTimers() })

const pending = (id: string, title: string, overrides: Partial<Obligation> = {}) => deadline({ id, title, dueDate: null, state: 'Pending', recurrenceMonths: 12, ...overrides })
const three = () => [
  pending('p1', 'Inspeção das mangueiras de incêndio', { category: 'Inspection', catalogKey: 'hoses', source: 'Standard', basis: 'ABNT NBR 12779' }),
  pending('p2', 'Para-raios (SPDA)', { recurrenceMonths: 6 }),
  pending('p3', 'Laudo de estanqueidade do gás', { recurrenceMonths: 0 }),
]
const saved = (id: string) => () => ({ body: deadline({ id, state: 'Ok' }) })
const answer = (label: string) => screen.getByLabelText(label)
const status = () => screen.getByRole('status').textContent

describe('the deadlines without a date, one at a time', () => {
  it('shows one deadline with its place in the count, and says the next due date before saving', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines([...building(), ...three().slice(1)]), 'PUT /building/obligations/p1/completion': saved('p1') })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    expect(await screen.findByRole('heading', { level: 1, name: 'Informar datas' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos prazos' })).toHaveAttribute('href', '/commitments')
    expect(await screen.findByText('1 de 3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Inspeção das mangueiras de incêndio' })).toBeInTheDocument()
    expect(screen.getByText('Todo ano · Norma · ABNT NBR 12779')).toBeInTheDocument()
    expect(screen.queryByText('Para-raios (SPDA)')).not.toBeInTheDocument()
    expect(screen.queryByText('Manutenção dos elevadores')).not.toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Situação' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Já foi feito', 'Nunca foi feito', 'Não se aplica'])
    expect(status()).toBe('Próximo vencimento—')
    expect(screen.getByRole('button', { name: 'Salvar e continuar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pular este prazo' })).toBeInTheDocument()

    fireEvent.change(answer('Quando foi a última vez?'), { target: { value: '2026-04-28' } })
    expect(status()).toBe('Próximo vencimento28/04/2027 em 126 dias')
    await user.click(screen.getByRole('button', { name: 'Salvar e continuar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: '2026-04-28', note: '', documentId: null }))
    expect(await screen.findByText('2 de 3')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Para-raios (SPDA)' })).toBeInTheDocument()
    expect(answer('Quando foi a última vez?')).toHaveValue('')
  })

  it('refuses a last time after today, and says when the due date it gives is already past', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/obligations': deadlines(three()) })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    fireEvent.change(await screen.findByLabelText('Quando foi a última vez?'), { target: { value: '2026-12-24' } })
    expect(screen.getByText('Escolha um dia até hoje.')).toBeInTheDocument()
    expect(status()).toBe('Próximo vencimento—')
    await user.click(screen.getByRole('button', { name: 'Salvar e continuar' }))
    expect(screen.getByText('1 de 3')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    fireEvent.change(answer('Quando foi a última vez?'), { target: { value: '2025-08-31' } })
    expect(status()).toBe('Próximo vencimento31/08/2026 Já venceu')
  })

  it('the report of a deadline done before becomes a document of the building and the proof of that record', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(three()),
      'POST /building/documents': () => ({ status: 201, body: { id: 'doc9' } }),
      'PUT /building/obligations/p1/completion': saved('p1'),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    fireEvent.change(await screen.findByLabelText('Quando foi a última vez?'), { target: { value: '2026-04-28' } })
    await user.upload(screen.getByLabelText('Tem o laudo ou certificado?'), new File(['x'], 'laudo.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Salvar e continuar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: '2026-04-28', note: '', documentId: 'doc9' }))
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ file: 'laudo.pdf' })
  })

  it('one never done gets the day to do it by, one that does not apply is closed with the reason, and the last one ends the visit', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(three()),
      'PUT /building/obligations/p1/due-date': saved('p1'), 'PUT /building/obligations/p2/cancel': saved('p2'), 'PUT /building/obligations/p3/completion': saved('p3'),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    await user.click(await screen.findByRole('button', { name: 'Nunca foi feito' }))
    expect(screen.queryByLabelText('Tem o laudo ou certificado?')).not.toBeInTheDocument()
    fireEvent.change(answer('Fazer até quando?'), { target: { value: '2027-04-30' } })
    expect(status()).toBe('Próximo vencimento30/04/2027 em 128 dias')
    await user.click(screen.getByRole('button', { name: 'Salvar e continuar' }))
    await screen.findByText('2 de 3')

    await user.click(screen.getByRole('button', { name: 'Não se aplica' }))
    expect(status()).toBe('Depois de salvarVai para Encerrados')
    await user.type(answer('Por quê?'), 'O prédio não tem para-raios.')
    await user.click(screen.getByRole('button', { name: 'Salvar e continuar' }))
    await screen.findByText('3 de 3')

    expect(screen.getByRole('button', { name: 'Deixar para depois' })).toBeInTheDocument()
    fireEvent.change(answer('Quando foi a última vez?'), { target: { value: '2026-12-01' } })
    expect(status()).toBe('Próximo vencimentoFeito, sem repetição: vai para Encerrados')
    await user.click(screen.getByRole('button', { name: 'Salvar e terminar' }))

    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
    expect(calls.filter((c) => c.method === 'PUT').map((c) => [c.path, c.body])).toEqual([
      ['/building/obligations/p1/due-date', { dueDate: '2027-04-30' }],
      ['/building/obligations/p2/cancel', { reason: 'O prédio não tem para-raios.' }],
      ['/building/obligations/p3/completion', { doneOn: '2026-12-01', note: '', documentId: null }],
    ])
  })

  it('when one fails the ones before stay saved, the screen says which one was not and goes on from it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(three()),
      'PUT /building/obligations/p1/due-date': saved('p1'),
      'PUT /building/obligations/p2/due-date': () => ({ status: 409, body: { title: 'Esta obrigação já está encerrada.', error_code: 'building.obligation_closed' } }),
      'PUT /building/obligations/p3/due-date': saved('p3'),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    for (const step of ['1 de 3', '2 de 3']) {
      await screen.findByText(step)
      await user.click(screen.getByRole('button', { name: 'Nunca foi feito' }))
      fireEvent.change(answer('Fazer até quando?'), { target: { value: '2027-02-10' } })
      await user.click(screen.getByRole('button', { name: 'Salvar e continuar' }))
    }

    expect(await screen.findByRole('alert')).toHaveTextContent('“Para-raios (SPDA)” não foi salvo: Esta obrigação já está encerrada. O que foi salvo antes continua salvo.')
    expect(screen.getByText('2 de 3')).toBeInTheDocument()
    expect(answer('Fazer até quando?')).toHaveValue('2027-02-10')

    await user.click(screen.getByRole('button', { name: 'Pular este prazo' }))
    expect(await screen.findByText('3 de 3')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nunca foi feito' }))
    fireEvent.change(answer('Fazer até quando?'), { target: { value: '2027-03-10' } })
    await user.click(screen.getByRole('button', { name: 'Salvar e terminar' }))

    await screen.findByRole('tab', { name: /^Prazos/ })
    expect(calls.filter((c) => c.method === 'PUT').map((c) => c.path)).toEqual(['/building/obligations/p1/due-date', '/building/obligations/p2/due-date', '/building/obligations/p3/due-date'])
  })

  it('what is left empty or skipped stays without a date', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(three().slice(0, 2)) })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/dates')

    await user.click(await screen.findByRole('button', { name: 'Salvar e continuar' }))
    expect(await screen.findByText('2 de 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Deixar para depois' }))

    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toBeInTheDocument()
    expect(calls.some((c) => c.method !== 'GET')).toBe(false)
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
    expect(screen.queryByRole('button', { name: 'Salvar e continuar' })).not.toBeInTheDocument()
  })
})
