import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { BuildingDocument, Obligation, Obligations } from '../../api/types'
import { todayISO } from '../../lib/dates'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()

const shift = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

function obligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'o1', title: 'Laudo do elevador', category: 'Inspection', dueDate: shift(-10), recurrenceMonths: 12, notes: '', state: 'Overdue',
    leadDays: 30, lastDoneOn: null, cancelReason: null, catalogKey: null, source: null, basis: null, completions: [], ...overrides,
  }
}

function obligations(items: Obligation[], counts: Partial<Obligations> = {}): Obligations {
  return { open: items.filter((o) => o.state !== 'Closed').length, overdue: 1, dueSoon: 1, pending: 0, items, ...counts }
}

function document(overrides: Partial<BuildingDocument> = {}): BuildingDocument {
  return { id: 'd1', title: 'Convenção do condomínio', category: 'Rules', fileName: 'convencao.pdf', contentType: 'application/pdf', size: 1_240_000, uploadedAt: `${today}T15:00:00Z`, useInAnswers: false, reading: 'NotRead', ...overrides }
}

const pdf = (name = 'laudo.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' })

/** The number under one of the counts at the top of the deadlines. */
async function tally(label: string) {
  return (await screen.findByText(label, { selector: 'dt' })).nextElementSibling?.textContent
}

describe('obligations', () => {
  it('a resident sees what is overdue, what is coming and the proof of the last time, and changes nothing', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/obligations': obligations([
        obligation({
          id: 'o3', title: 'Limpeza da caixa d\'água', category: 'Maintenance', dueDate: shift(120), recurrenceMonths: 6, state: 'Ok', lastDoneOn: shift(-60),
          completions: [{ id: 'c1', doneOn: shift(-60), dueDate: shift(-58), onTime: true, note: 'Com laudo.', documentId: 'd9' }],
        }),
        obligation({ id: 'o2', title: 'Seguro do prédio', category: 'Insurance', dueDate: shift(20), state: 'DueSoon', notes: 'Apólice com a corretora.' }),
        obligation(),
        obligation({ id: 'o4', title: 'Laudo do para-raios', state: 'Closed', cancelReason: 'Retirado na reforma.' }),
      ]),
    })
    renderAt('/obligations')

    expect(await tally('Vencidos')).toBe('1')
    expect(await tally('Vencem em breve')).toBe('1')
    expect(await tally('Em dia')).toBe('1 de 3')
    expect(screen.getByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
    const order = within(screen.getByRole('list', { name: 'Prazos do prédio' })).getAllByRole('listitem').map((li) => li.textContent)
    expect(['Laudo do elevador', 'Seguro do prédio', 'Limpeza da caixa d\'água'].map((title, i) => order[i]?.startsWith(title))).toEqual([true, true, true])
    const elevator = screen.getByText('Laudo do elevador').closest('li')!
    expect(within(elevator).getByText(/^Vencida desde \d\d\/\d\d$/)).toBeInTheDocument()
    expect(within(elevator).getByText('Laudos e vistorias')).toBeInTheDocument()
    expect(within(elevator).getByText('Todo ano')).toBeInTheDocument()
    const insurance = screen.getByText('Seguro do prédio').closest('li')!
    expect(within(insurance).getByText('Vence em 20 dias')).toBeInTheDocument()
    expect(within(insurance).getByText('Apólice com a corretora.')).toBeInTheDocument()
    const tank = screen.getByText('Limpeza da caixa d\'água').closest('li')!
    expect(within(tank).getByText(/^Vence em \d\d\/\d\d\/\d{4}$/)).toBeInTheDocument()
    expect(within(tank).getByText('A cada 6 meses')).toBeInTheDocument()
    expect(within(tank).getByText(/^Feita pela última vez em .*, no prazo\. Com laudo\.$/)).toBeInTheDocument()
    expect(within(tank).getByRole('button', { name: 'Ver comprovante' })).toBeInTheDocument()
    const closed = screen.getByText('Laudo do para-raios').closest('li')!
    expect(within(closed).getByText('Cancelada')).toBeInTheDocument()
    expect(within(closed).getByText('Cancelado: Retirado na reforma.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Encerradas' })).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: 'Adicionar prazo' })).not.toBeInTheDocument()
    expect(screen.queryByText('Registrar renovação')).not.toBeInTheDocument()
  })

  it('says when nothing is overdue and when there is nothing registered', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': obligations([obligation({ state: 'Ok' }), obligation({ id: 'o2', state: 'Ok' })], { overdue: 0, dueSoon: 0 }) })
    renderAt('/obligations')
    expect(await tally('Vencidos')).toBe('0')
    expect(await tally('Vencem em breve')).toBe('0')
    expect(await tally('Em dia')).toBe('2 de 2')
  })

  it('the team adds a deadline of its own, with the days of notice', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': obligations([], { overdue: 0, dueSoon: 0 }),
      'POST /building/obligations': () => ({ status: 201, body: obligation() }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar prazo' }))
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
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Salvar obrigação' })).not.toBeInTheDocument())
  })

  it('a renewal with no due date says when it was done, neither on time nor late', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/obligations': obligations([obligation({
        state: 'Ok', dueDate: shift(300), lastDoneOn: shift(-65),
        completions: [{ id: 'c1', doneOn: shift(-65), dueDate: null, onTime: null, note: '', documentId: null }],
      })], { overdue: 0, dueSoon: 0 }),
    })
    renderAt('/obligations')

    const row = (await screen.findByText('Laudo do elevador')).closest('li')!
    expect(within(row).getByText(/^Feita pela última vez em [^,]+\.$/)).toBeInTheDocument()
  })

  const pendingOne = () => obligation({
    id: 'p1', title: 'Assembleia geral ordinária', category: 'Assembly', dueDate: null, state: 'Pending', catalogKey: 'general-assembly',
    source: 'Law', basis: 'Código Civil, art. 1.350',
  })

  it('come first, with how to date them, and are counted apart', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'),
      'GET /building/obligations': obligations([pendingOne(), obligation()], { overdue: 1, dueSoon: 0, pending: 1 }),
    })
    renderAt('/commitments?tab=deadlines')

    const pending = (await screen.findByRole('heading', { name: 'A informar (1)' })).closest('section')!
    expect(within(pending).getByText('Assembleia geral ordinária')).toBeInTheDocument()
    expect(within(pending).queryByText('Laudo do elevador')).not.toBeInTheDocument()
    expect(within(pending).getByRole('button', { name: 'Informar a última vez' })).toBeInTheDocument()
    expect(within(pending).getByRole('button', { name: 'Nunca foi feito' })).toBeInTheDocument()
    expect(within(pending).getByText('Lei')).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Prazos do prédio' })
    expect(pending.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(list).queryByText('Assembleia geral ordinária')).not.toBeInTheDocument()
    expect(await tally('A informar')).toBe('1')
    expect(await tally('Em dia')).toBe('0 de 2')
  })

  it('one never done gets the date it must be done by', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /building/obligations': obligations([pendingOne()], { overdue: 0, dueSoon: 0, pending: 1 }),
      'PUT /building/obligations/p1/due-date': () => ({ body: obligation({ id: 'p1', dueDate: shift(40), state: 'Ok' }) }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    await user.click(await screen.findByRole('button', { name: 'Nunca foi feito' }))
    await user.click(screen.getByRole('button', { name: 'Salvar data' }))
    expect(await screen.findByText('Informe a data.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Deve ser feito até'), '2027-04-30')
    await user.click(screen.getByRole('button', { name: 'Salvar data' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ dueDate: '2027-04-30' }))
    await waitFor(() => expect(screen.queryByLabelText('Deve ser feito até')).not.toBeInTheDocument())
  })

  it('one that does not apply to the building is closed with the reason, without a date', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'GET /building/obligations': obligations([pendingOne()], { overdue: 0, dueSoon: 0, pending: 1 }),
      'PUT /building/obligations/p1/cancel': () => ({ body: obligation({ id: 'p1', state: 'Closed', cancelReason: 'Feita pela administradora.' }) }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    const pending = (await screen.findByRole('heading', { name: 'A informar (1)' })).closest('section')!
    await user.click(within(pending).getByRole('button', { name: 'Não se aplica mais' }))
    await user.type(screen.getByLabelText('Por que esta obrigação não se aplica mais'), 'Feita pela administradora.')
    await user.click(screen.getByRole('button', { name: 'Encerrar obrigação' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ reason: 'Feita pela administradora.' }))
  })

  it('one done before gets the day it was last done, as a renewal', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /building/obligations': obligations([pendingOne()], { overdue: 0, dueSoon: 0, pending: 1 }),
      'PUT /building/obligations/p1/completion': () => ({ body: obligation({ id: 'p1', state: 'Ok' }) }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    await user.click(await screen.findByRole('button', { name: 'Informar a última vez' }))
    await user.clear(screen.getByLabelText('Quando foi feito da última vez'))
    await user.type(screen.getByLabelText('Quando foi feito da última vez'), '2026-04-28')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: '2026-04-28', note: '', documentId: null }))
  })

  it('a building with nothing from the catalog is offered to build its agenda from it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': obligations([obligation()]) })
    renderAt('/obligations')

    const offer = (await screen.findByRole('heading', { name: 'Montar a agenda pelo catálogo' })).closest('section')!
    expect(within(offer).getByRole('link', { name: 'Abrir o catálogo' })).toHaveAttribute('href', '/obligations/catalog')
  })

  it('a building that used the catalog keeps only a link to it, and a catalog deadline shows its basis', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'),
      'GET /building/obligations': obligations([obligation({ catalogKey: 'elevator-ria', source: 'Standard', basis: 'ABNT NBR 16083' })]),
    })
    renderAt('/obligations')

    expect(await screen.findByRole('link', { name: 'Catálogo de obrigações' })).toHaveAttribute('href', '/obligations/catalog')
    expect(screen.queryByRole('heading', { name: 'Montar a agenda pelo catálogo' })).not.toBeInTheDocument()
    const row = screen.getByText('Laudo do elevador').closest('li')!
    expect(within(row).getByText('Norma')).toBeInTheDocument()
    expect(within(row).getByText('ABNT NBR 16083')).toBeInTheDocument()
  })

  it('a resident sees what is still to be dated, with no way to change it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': obligations([pendingOne()], { overdue: 0, dueSoon: 0, pending: 1 }) })
    renderAt('/obligations')

    const pending = (await screen.findByRole('heading', { name: 'A informar (1)' })).closest('section')!
    expect(within(pending).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Montar a agenda pelo catálogo' })).not.toBeInTheDocument()
  })

  it('the team renews only what is past due or near, and any deadline can stop applying', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'),
      'GET /building/obligations': obligations([
        obligation(), obligation({ id: 'o2', title: 'Seguro do prédio', category: 'Insurance', dueDate: shift(200), state: 'Ok' }),
        obligation({ id: 'o3', title: 'Recarga dos extintores', category: 'License', dueDate: shift(20), state: 'DueSoon' }),
      ]),
    })
    renderAt('/obligations')

    const due = (await screen.findByText('Laudo do elevador')).closest('li')!
    const far = screen.getByText('Seguro do prédio').closest('li')!
    const near = screen.getByText('Recarga dos extintores').closest('li')!
    expect(within(due).getByRole('button', { name: 'Registrar renovação' })).toBeInTheDocument()
    expect(within(near).getByRole('button', { name: 'Registrar renovação' })).toBeInTheDocument()
    expect(within(far).queryByRole('button', { name: 'Registrar renovação' })).not.toBeInTheDocument()
    expect(within(far).getByRole('button', { name: 'Não se aplica mais' })).toBeInTheDocument()
  })

  it('the team records the renewal of a deadline, storing the proof as a document first', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': obligations([obligation()]),
      'POST /building/documents': () => ({ status: 201, body: document({ id: 'd9' }) }),
      'PUT /building/obligations/o1/completion': () => ({ body: obligation({ state: 'Ok' }) }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    await user.click(await screen.findByRole('button', { name: 'Registrar renovação' }))
    expect(screen.getByText('O próximo vencimento é contado a partir do dia em que foi feita.')).toBeInTheDocument()
    expect(screen.getByLabelText('Feita em')).toHaveValue(today)
    await user.type(screen.getByLabelText('Observação (opcional)'), 'Sem ressalvas.')
    await user.upload(screen.getByLabelText('Comprovante (opcional)'), pdf())
    const form = screen.getByLabelText('Feita em').closest('form')!
    await user.click(within(form).getByRole('button', { name: 'Confirmar renovação' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: today, note: 'Sem ressalvas.', documentId: 'd9' }))
    expect(calls.find((c) => c.path === '/building/documents')?.body).toEqual({ file: 'laudo.pdf' })
    await waitFor(() => expect(screen.queryByLabelText('Feita em')).not.toBeInTheDocument())
  })

  it('an obligation that happens once warns that it will be closed, and needs no proof', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': obligations([obligation({ recurrenceMonths: 0 })]),
      'PUT /building/obligations/o1/completion': () => ({ body: obligation({ state: 'Closed' }) }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    await user.click(await screen.findByRole('button', { name: 'Marcar como feita' }))
    expect(screen.getByText('Esta obrigação acontece uma vez só, então será encerrada.')).toBeInTheDocument()
    await user.click(within(screen.getByLabelText('Feita em').closest('form')!).getByRole('button', { name: 'Marcar como feita' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: today, note: '', documentId: null }))
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('the team closes an obligation that no longer applies, with the reason', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': obligations([obligation()]),
      'PUT /building/obligations/o1/cancel': () => ({ status: 409, body: { title: 'Esta obrigação já está encerrada.', error_code: 'building.obligation_closed' } }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    await user.click(await screen.findByRole('button', { name: 'Não se aplica mais' }))
    await user.click(screen.getByRole('button', { name: 'Encerrar obrigação' }))
    expect(await screen.findByText('Informe o motivo.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Por que esta obrigação não se aplica mais'), 'Elevador desativado')
    await user.click(screen.getByRole('button', { name: 'Encerrar obrigação' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Esta obrigação já está encerrada.')
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ reason: 'Elevador desativado' })
    expect(screen.getByLabelText('Por que esta obrigação não se aplica mais')).toHaveValue('Elevador desativado')
  })
})

describe('deadlines on a wide screen', () => {
  const real = window.matchMedia
  afterEach(() => { window.matchMedia = real })

  it('shows the deadlines in a table with the renewal in the row', async () => {
    window.matchMedia = (query: string) => ({ ...real(query), matches: query.includes('min-width') })
    signIn()
    fakeApi({
      'GET /me': me('Staff'),
      'GET /building/obligations': obligations([
        obligation({ id: 'o2', title: 'Seguro do prédio', category: 'Insurance', dueDate: shift(200), state: 'Ok', lastDoneOn: shift(-165),
          completions: [{ id: 'c1', doneOn: shift(-165), dueDate: shift(-160), onTime: true, note: '', documentId: 'd9' }] }),
        obligation(),
      ]),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    const table = await screen.findByRole('table', { name: 'Prazos do prédio' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Prazo', 'Repetição', 'Última vez', 'Vencimento', 'Situação', 'Ações'])
    const rows = within(table).getAllByRole('row').slice(1)
    expect(within(rows[0]!).getByText('Laudo do elevador')).toBeInTheDocument()
    const insurance = within(table).getByText('Seguro do prédio').closest('tr')!
    expect(within(insurance).getByText('Em dia')).toBeInTheDocument()
    expect(within(insurance).getByRole('button', { name: 'Ver comprovante' })).toBeInTheDocument()
    // A deadline far away waits for its turn: no renewal yet, but it can still stop applying.
    expect(within(insurance).queryByRole('button', { name: 'Registrar renovação' })).not.toBeInTheDocument()
    expect(within(insurance).getByRole('button', { name: 'Não se aplica mais' })).toBeInTheDocument()

    await user.click(within(rows[0]!).getByRole('button', { name: 'Registrar renovação' }))
    expect(screen.getByLabelText('Feita em')).toHaveValue(today)
    expect(screen.getByRole('button', { name: 'Confirmar renovação' })).toBeInTheDocument()
  })
})
