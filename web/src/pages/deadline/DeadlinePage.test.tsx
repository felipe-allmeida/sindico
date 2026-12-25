import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { building, deadline, deadlines, freezeToday, today } from '../../test/deadlines'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

beforeEach(freezeToday)
afterEach(() => { vi.useRealTimers() })

const fact = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling!.textContent

describe('one deadline, open', () => {
  it('shows how far the due date is, the note, the whole history and, on the side, the notice, the repetition, what asks for it and the category', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments/deadlines/o2')

    expect(await screen.findByRole('heading', { level: 1, name: 'Recarga dos extintores' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos prazos' })).toHaveAttribute('href', '/commitments')
    expect(screen.getByText('Venceu em 17/12/2026, há 6 dias')).toBeInTheDocument()
    expect(screen.getByText('São 14 extintores.')).toBeInTheDocument()

    const history = screen.getByRole('list', { name: 'Histórico' })
    expect(within(history).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '17/12/2025No prazo · Extintores Modelo · 14 extintores recarregadosVer comprovante',
      '20/12/2024Com atraso · Elevadores Modelo'.replace('Elevadores Modelo', '').replace(' · ', '') + 'Falta o laudo',
    ])
    expect(within(history).getByRole('button', { name: 'Ver comprovante' })).toBeInTheDocument()

    expect([fact('Aviso por e-mail'), fact('Repetição'), fact('Exigido por'), fact('Categoria')])
      .toEqual(['Enviado em 17/11/2026', 'Todo ano', 'Norma\nABNT NBR 12962', 'Manutenção'])
    expect(screen.getByRole('button', { name: 'Registrar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Não se aplica mais' })).toBeInTheDocument()
  })

  it('records a deadline even ahead of its date, saying the next due date before saving', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(building()),
      'PUT /building/obligations/o4/completion': () => ({ body: deadline({ id: 'o4' }) }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/o4')

    expect(await screen.findByText('Vence em 20/08/2027, em 240 dias')).toBeInTheDocument()
    expect(fact('Aviso por e-mail')).toBe('Em 21/06/2027, para a equipe')
    expect(fact('Exigido por')).toBe('Lei\nLei Complementar 14.376/2013, do RS')
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    const form = screen.getByRole('form', { name: 'Registrar: Alvará dos bombeiros (APPCI)' })
    expect(within(form).getByRole('status')).toHaveTextContent('Próximo vencimento: 23/12/2031')
    expect(within(form).getByLabelText('Quando foi feito?')).toHaveValue(today)

    await user.click(within(form).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Registrar' }))
    await user.clear(screen.getByLabelText('Empresa'))
    await user.type(screen.getByLabelText('Empresa'), 'Engenharia Modelo')
    await user.click(screen.getByRole('button', { name: 'Registrar sem laudo' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: today, company: 'Engenharia Modelo', note: '', documentId: null }))
    await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument())
  })

  it('closes a deadline that no longer applies, with the reason, and keeps what the API refused on the screen', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()),
      'PUT /building/obligations/o1/cancel': () => ({ status: 409, body: { title: 'Esta obrigação já está encerrada.', error_code: 'building.obligation_closed' } }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/o1')

    await user.click(await screen.findByRole('button', { name: 'Não se aplica mais' }))
    await user.click(screen.getByRole('button', { name: 'Encerrar obrigação' }))
    expect(await screen.findByText('Informe o motivo.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Por que esta obrigação não se aplica mais'), 'Elevador desativado')
    await user.click(screen.getByRole('button', { name: 'Encerrar obrigação' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta obrigação já está encerrada.')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ reason: 'Elevador desativado' })
  })

  it('a resident reads the deadline and its history, with no button of the team', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments/deadlines/o1')

    expect(await screen.findByText('Vence em 28/12/2026, em 5 dias')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Histórico' })).getAllByRole('listitem')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Não se aplica mais' })).not.toBeInTheDocument()
    expect(screen.queryByText('Exigido por')).not.toBeInTheDocument()
  })

  it('a closed deadline says why and offers nothing; one without a date points to the screen that dates it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    const cancelled = renderAt('/commitments/deadlines/o6')
    expect(await screen.findByText('Encerrado: não se aplica mais')).toBeInTheDocument()
    expect(screen.getByText('Motivo: Gerador vendido.')).toBeInTheDocument()
    expect(screen.getByText('Nada registrado ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument()
    expect(screen.queryByText('Aviso por e-mail')).not.toBeInTheDocument()
    cancelled.unmount()

    const done = renderAt('/commitments/deadlines/o5')
    expect(await screen.findByText('Feito e encerrado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument()
    done.unmount()

    renderAt('/commitments/deadlines/p1')
    expect(await screen.findByText('Sem data')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Informar datas' })).toHaveAttribute('href', '/commitments/deadlines/dates')
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument()
  })

  it('says when the deadline does not exist, and when the list could not be read', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    const missing = renderAt('/commitments/deadlines/nope')
    expect(await screen.findByText('Este prazo não foi encontrado.')).toBeInTheDocument()
    missing.unmount()

    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': () => ({ status: 500, body: { title: 'Falhou.' } }) })
    renderAt('/commitments/deadlines/o1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo deu errado. Tente de novo.')
  })
})
