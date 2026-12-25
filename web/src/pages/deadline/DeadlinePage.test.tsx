import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { building, deadline, deadlines, freezeToday, today } from '../../test/deadlines'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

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
      '20/12/2024Com atrasoFalta o laudoAnexar comprovante',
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

  it('corrects what was written about the deadline, starting from what it says today, and tells that the history stays', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(building()),
      'PUT /building/obligations/o2': () => ({ body: deadline({ id: 'o2' }) }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/o2')

    await user.click(await screen.findByRole('button', { name: 'Corrigir' }))
    expect(screen.getByRole('heading', { name: 'Corrigir prazo' })).toBeInTheDocument()
    expect(screen.getByText('O histórico não muda: o que foi registrado continua no prazo ou com atraso, como estava. O aviso por e-mail segue a data nova.')).toBeInTheDocument()
    expect([screen.getByLabelText('O que precisa ser feito'), screen.getByLabelText('Vencimento'), screen.getByLabelText('Avisar quantos dias antes'), screen.getByLabelText('Observações (opcional)')].map((f) => (f as HTMLInputElement).value))
      .toEqual(['Recarga dos extintores', '2026-12-17', '30', 'São 14 extintores.'])

    await user.clear(screen.getByLabelText('O que precisa ser feito'))
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.type(screen.getByLabelText('O que precisa ser feito'), 'Recarga e teste dos extintores')
    await choose(user, 'Categoria', 'Laudos e vistorias')
    fireEvent.change(screen.getByLabelText('Vencimento'), { target: { value: '2027-01-15' } })
    await choose(user, 'Repetição', 'A cada 6 meses')
    await user.clear(screen.getByLabelText('Avisar quantos dias antes'))
    await user.type(screen.getByLabelText('Avisar quantos dias antes'), '45')
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')).toEqual({
      method: 'PUT', path: '/building/obligations/o2',
      body: { title: 'Recarga e teste dos extintores', category: 'Inspection', dueDate: '2027-01-15', recurrenceMonths: 6, notes: 'São 14 extintores.', leadDays: 45 },
    }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Corrigir prazo' })).not.toBeInTheDocument())
  })

  it('keeps on the screen what the API refused of a correction, and leaves the form without saving', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()),
      'PUT /building/obligations/o1': () => ({ status: 409, body: { title: 'Esta obrigação já está encerrada.', error_code: 'building.obligation_closed' } }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/o1')

    await user.click(await screen.findByRole('button', { name: 'Corrigir' }))
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta obrigação já está encerrada.')
    expect(calls.filter((c) => c.method === 'PUT')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('heading', { name: 'Corrigir prazo' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Corrigir' })).toBeInTheDocument()
  })

  it('attaches the report to a record left without one: the file becomes a document of the building and the proof of that record', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()),
      'POST /building/documents': () => ({ status: 201, body: { id: 'doc9' } }),
      'PUT /building/obligations/o1/completions/c-2026-09-28/proof': () => ({ body: deadline() }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/o1')

    const history = await screen.findByRole('list', { name: 'Histórico' })
    expect(within(history).getAllByRole('button', { name: 'Anexar comprovante' })).toHaveLength(1)
    await user.click(within(history).getByRole('button', { name: 'Anexar comprovante' }))
    const form = within(history).getByRole('form', { name: 'Comprovante do registro de 28/09/2026' })
    await user.click(within(form).getByRole('button', { name: 'Salvar laudo' }))
    expect(within(form).getByText('Escolha um arquivo.')).toBeInTheDocument()
    expect(calls.some((c) => c.method !== 'GET')).toBe(false)

    await user.upload(within(form).getByLabelText('Laudo de 28/09/2026'), new File(['x'], 'laudo-setembro.pdf', { type: 'application/pdf' }))
    await user.click(within(form).getByRole('button', { name: 'Salvar laudo' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')).toEqual({ method: 'PUT', path: '/building/obligations/o1/completions/c-2026-09-28/proof', body: { documentId: 'doc9' } }))
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ file: 'laudo-setembro.pdf' })
  })

  it('says what the API refused of a report, and the record of a closed deadline takes its report too', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines(building().map((o) => (o.id === 'o5' ? { ...o, completions: [{ ...o.completions[0]!, documentId: null, fileName: null }] } : o))),
      'POST /building/documents': () => ({ status: 201, body: { id: 'doc9' } }),
      'PUT /building/obligations/o5/completions/c-2026-05-14/proof': () => ({ status: 409, body: { title: 'Este registro já tem comprovante.', error_code: 'building.completion_has_proof' } }),
    })
    const user = userEvent.setup()
    renderAt('/commitments/deadlines/o5')

    await user.click(await screen.findByRole('button', { name: 'Anexar comprovante' }))
    expect(screen.queryByRole('button', { name: 'Corrigir' })).not.toBeInTheDocument()
    await user.upload(screen.getByLabelText('Laudo de 14/05/2026'), new File(['x'], 'laudo.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Salvar laudo' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Este registro já tem comprovante.')

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })

  it('a resident reads the deadline and its history, with no button of the team', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments/deadlines/o1')

    expect(await screen.findByText('Vence em 28/12/2026, em 5 dias')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Histórico' })).getAllByRole('listitem')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Registrar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Não se aplica mais' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Corrigir' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Anexar comprovante' })).not.toBeInTheDocument()
    expect(screen.getByText('Falta o laudo')).toBeInTheDocument()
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
