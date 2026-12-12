import { screen, waitFor, within, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { BuildingDocument, Notice, Obligation, Obligations } from '../../../api/types'
import { fullDate, todayISO } from '../../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'

const today = todayISO()
const shift = (days: number) => new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

function obligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'o1', title: 'Laudo do elevador', category: 'Inspection', dueDate: shift(-10), recurrenceMonths: 12, notes: '', state: 'Overdue',
    lastDoneOn: null, cancelReason: null, completions: [], ...overrides,
  }
}

function obligations(items: Obligation[], counts: Partial<Obligations> = {}): Obligations {
  return { open: items.filter((o) => o.state !== 'Closed').length, overdue: 1, dueSoon: 1, items, ...counts }
}

const notice = (id: string, title: string, body = 'Quinta, das 9h às 12h.'): Notice => ({ id, title, body, publishedAt: new Date().toISOString() })

function document(overrides: Partial<BuildingDocument> = {}): BuildingDocument {
  return { id: 'd1', title: 'Convenção do condomínio', category: 'Rules', fileName: 'convencao.pdf', contentType: 'application/pdf', size: 1_240_000, uploadedAt: `${today}T15:00:00Z`, useInAnswers: false, reading: 'NotRead', ...overrides }
}

const pdf = (name = 'laudo.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' })

describe('obligations', () => {
  it('a resident sees what is overdue, what is coming and the proof of the last time, and changes nothing', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/obligations': obligations([
        obligation(),
        obligation({ id: 'o2', title: 'Seguro do prédio', category: 'Insurance', dueDate: shift(20), state: 'DueSoon', notes: 'Apólice com a corretora.' }),
        obligation({
          id: 'o3', title: 'Limpeza da caixa d\'água', category: 'Maintenance', dueDate: shift(120), recurrenceMonths: 6, state: 'Ok', lastDoneOn: shift(-60),
          completions: [{ id: 'c1', doneOn: shift(-60), dueDate: shift(-58), onTime: true, note: 'Com laudo.', documentId: 'd9' }],
        }),
        obligation({ id: 'o4', title: 'Laudo do para-raios', state: 'Closed', cancelReason: 'Retirado na reforma.' }),
      ]),
    })
    renderAt('/obligations')

    expect(await screen.findByText('1 obrigação vencida.')).toBeInTheDocument()
    expect(screen.getByText('1 vence nos próximos 30 dias.')).toBeInTheDocument()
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

    expect(screen.queryByRole('button', { name: 'Adicionar obrigação' })).not.toBeInTheDocument()
    expect(screen.queryByText('Marcar como feita')).not.toBeInTheDocument()
  })

  it('says when nothing is overdue and when there is nothing registered', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': obligations([obligation({ state: 'Ok' }), obligation({ id: 'o2', state: 'Ok' })], { overdue: 0, dueSoon: 0 }) })
    renderAt('/obligations')
    expect(await screen.findByText('Nada vencido entre 2 obrigações.')).toBeInTheDocument()
    expect(screen.queryByText(/próximos 30 dias/)).not.toBeInTheDocument()
  })

  it('the team adds an obligation', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': obligations([], { overdue: 0, dueSoon: 0 }),
      'POST /building/obligations': () => ({ status: 201, body: obligation() }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar obrigação' }))
    await user.click(screen.getByRole('button', { name: 'Salvar obrigação' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Informe a data.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('O que precisa ser feito'), 'Alvará dos bombeiros')
    await user.selectOptions(screen.getByLabelText('Categoria'), 'Alvarás e licenças')
    await user.type(screen.getByLabelText('Vencimento'), '2027-03-15')
    await user.selectOptions(screen.getByLabelText('Repetição'), 'A cada 3 anos')
    await user.click(screen.getByRole('button', { name: 'Salvar obrigação' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body)
      .toEqual({ title: 'Alvará dos bombeiros', category: 'License', dueDate: '2027-03-15', recurrenceMonths: 36, notes: '' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Salvar obrigação' })).not.toBeInTheDocument())
  })

  it('the team marks an obligation as done, storing the proof as a document first', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': obligations([obligation()]),
      'POST /building/documents': () => ({ status: 201, body: document({ id: 'd9' }) }),
      'PUT /building/obligations/o1/completion': () => ({ body: obligation({ state: 'Ok' }) }),
    })
    const user = userEvent.setup()
    renderAt('/obligations')

    await user.click(await screen.findByRole('button', { name: 'Marcar como feita' }))
    expect(screen.getByText('O próximo vencimento é contado a partir do dia em que foi feita.')).toBeInTheDocument()
    expect(screen.getByLabelText('Feita em')).toHaveValue(today)
    await user.type(screen.getByLabelText('Observação (opcional)'), 'Sem ressalvas.')
    await user.upload(screen.getByLabelText('Comprovante (opcional)'), pdf())
    const form = screen.getByLabelText('Feita em').closest('form')!
    await user.click(within(form).getByRole('button', { name: 'Marcar como feita' }))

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

describe('notices', () => {
  it('a resident reads the notices and cannot write or withdraw', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização', 'Sábado de manhã.')] })
    renderAt('/notices')

    expect(await screen.findByRole('heading', { name: 'Falta de água' })).toBeInTheDocument()
    expect(screen.getByText('Quinta, das 9h às 12h.')).toBeInTheDocument()
    expect(screen.getByText('Sábado de manhã.')).toBeInTheDocument()
    expect(screen.getAllByText(/^Publicado hoje às /)).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Escrever aviso' })).not.toBeInTheDocument()
    expect(screen.queryByText('Retirar aviso')).not.toBeInTheDocument()
  })

  it('the team publishes a notice', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [], 'POST /building/notices': () => ({ status: 201, body: notice('n1', 'Falta de água') }) })
    const user = userEvent.setup()
    renderAt('/notices')

    expect(await screen.findByText('Nenhum aviso no momento.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Escrever aviso' }))
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Escreva o aviso.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Título'), 'Falta de água')
    await user.type(screen.getByLabelText('Aviso'), 'Quinta, das 9h às 12h.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), [new File(['x'], 'planta.pdf', { type: 'application/pdf' }), new File(['y'], 'foto.png', { type: 'image/png' })])
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Falta de água', body: 'Quinta, das 9h às 12h.', files: ['planta.pdf', 'foto.png'] }))
    await waitFor(() => expect(screen.queryByLabelText('Aviso')).not.toBeInTheDocument())
  })

  it('a notice shows its files to everyone and how the sending went only to the team', async () => {
    signIn()
    const sent: Notice = { ...notice('n1', 'Obra na garagem'), attachments: [{ id: 'a1', fileName: 'planta.pdf', contentType: 'application/pdf', size: 10 }], delivery: { sent: 12, waiting: 3, failed: 0, noPhone: 2 } }
    fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [sent] })
    renderAt('/notices')

    expect(await screen.findByRole('button', { name: 'planta.pdf' })).toBeInTheDocument()
    expect(screen.getByText('WhatsApp: 12 receberam · 3 recebem quando escreverem · 2 sem celular')).toBeInTheDocument()
  })

  it('a notice refuses more than five files before sending', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [] })
    const user = userEvent.setup()
    renderAt('/notices')

    await user.click(await screen.findByRole('button', { name: 'Escrever aviso' }))
    await user.type(screen.getByLabelText('Título'), 'Fotos')
    await user.type(screen.getByLabelText('Aviso'), 'Seguem.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), Array.from({ length: 6 }, (_, i) => new File(['x'], `f${i}.png`, { type: 'image/png' })))
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))

    expect(screen.getByText('Um aviso leva no máximo 5 arquivos.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })
})

describe('conversations', () => {
  it('the team sees on the home page how the assistant was used and what stays open', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /conversations/summary': { days: 30, people: 4, messages: 12, answered: 7, noAnswer: 3, requestsOpened: 2, unanswered: [{ userId: 'u7', text: 'quais operadoras de internet atendem o prédio?', at: '2026-12-08T18:01:00Z' }] },
      'GET /tickets/overview': { days: 30, stalledDays: 3, stalled: 1, oldest: [{ id: 't1', number: 41, subject: 'Portão travando', status: 'Open', openedAt: '2026-12-01T10:00:00Z' }], opened: 5, byCategory: [{ category: 'Maintenance', count: 4 }, { category: 'Billing', count: 1 }], resolved: 2, averageResolutionHours: 20 },
    })
    renderAt('/')

    expect(await screen.findByText('Assistente do WhatsApp, últimos 30 dias')).toBeInTheDocument()
    expect(screen.getByText('Dúvidas respondidas sem a equipe').nextElementSibling).toHaveTextContent('7')
    expect(screen.getByRole('link', { name: /quais operadoras de internet/ })).toHaveAttribute('href', '/conversations/u7')
    expect(await screen.findByText('Chamados abertos há mais de 3 dias')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Portão travando/ })).toHaveAttribute('href', '/tickets/t1')
    expect(screen.getByText('Manutenção').nextElementSibling).toHaveTextContent('4')
    expect(screen.getByText('2 resolvidos, em média 20 horas depois de abertos.')).toBeInTheDocument()
  })

  it('the team reads what a person asked and what the assistant answered', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'GET /members': [{ userId: 'u7', name: 'Rita Moradora', email: 'rita@predio.test', role: 'Resident' }],
      'GET /units': [],
      'GET /conversations': [{ userId: 'u7', lastAt: '2026-12-08T18:01:00Z', asked: 2 }],
      'GET /conversations/u7': [
        { id: 'm1', fromPerson: true, text: 'quanto custa reservar o coliving?', files: 0, at: '2026-12-08T18:01:00Z' },
        { id: 'm2', fromPerson: false, text: 'Custa R$ 350,00 por reserva.', files: 0, at: '2026-12-08T18:01:01Z' },
        { id: 'm3', fromPerson: true, text: '', files: 0, at: '2026-12-08T18:02:00Z' },
      ],
    })
    const user = userEvent.setup()
    renderAt('/conversations')

    await user.click(await screen.findByRole('link', { name: /Rita Moradora/ }))

    expect(await screen.findByText('quanto custa reservar o coliving?')).toBeInTheDocument()
    expect(screen.getByText('Custa R$ 350,00 por reserva.')).toBeInTheDocument()
    expect(screen.getByText(/^Assistente/)).toBeInTheDocument()
    expect(screen.getByText('Mensagem sem texto, como um áudio.')).toBeInTheDocument()
  })

  it('a resident has no link to the conversations', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [] })
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Conversas' })).not.toBeInTheDocument()
  })
})

describe('common areas', () => {
  const area = { id: 'a1', name: 'Coliving', hours: 'Todos os dias, das 8h às 22h', capacity: 20, needsBooking: true, rules: 'Sem som alto.' }

  it('a resident sees the areas and cannot change them', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [area] })
    renderAt('/areas')

    expect(await screen.findByText('Todos os dias, das 8h às 22h')).toBeInTheDocument()
    expect(screen.getByText('20 pessoas')).toBeInTheDocument()
    expect(screen.getByText('Pelo dia inteiro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Adicionar área' })).not.toBeInTheDocument()
  })

  it('the team sees the photo of an area on its card and edits the area on its own page', async () => {
    signIn()
    const withPhoto = { ...area, photos: [{ id: 'p1', fileName: 'sala.png' }] }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [withPhoto],
      'POST /building/areas/a1/photos': withPhoto, 'DELETE /building/areas/a1/photos/p1': () => ({ status: 204 }),
      'PUT /building/areas/a1/remove': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/areas')

    expect(await screen.findByText('Todos os dias, das 8h às 22h')).toBeInTheDocument()
    expect(screen.queryByText('Adicionar fotos')).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Editar Coliving' }))

    expect(await screen.findByText('Até 6 fotos. A assistente envia no WhatsApp para quem perguntar da área.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome')).toHaveValue('Coliving')
    await user.upload(screen.getByLabelText('Adicionar fotos de Coliving'), new File(['x'], 'mesa.jpg', { type: 'image/jpeg' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/building/areas/a1/photos')).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Remover foto sala.png' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/building/areas/a1/photos/p1')).toBe(true))

    await user.click(screen.getByRole('button', { name: 'Remover Coliving' }))
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/building/areas/a1/remove')).toBe(true))
  })

  it('an area with several photos shows one at a time and an area without any says so', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [{ ...area, photos: [{ id: 'p1', fileName: 'a.png' }, { id: 'p2', fileName: 'b.png' }] }, { ...area, id: 'a2', name: 'Bar 2' }] })
    renderAt('/areas')

    expect(await screen.findByRole('button', { name: 'Foto 1 de 2' })).toHaveAttribute('aria-current', 'true')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Foto 2 de 2' }))
    expect(screen.getByRole('button', { name: 'Foto 2 de 2' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Sem foto ainda')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar Coliving' })).not.toBeInTheDocument()
  })

  it('a resident cannot open the page that edits an area', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [area] })
    renderAt('/areas/a1')

    expect(await screen.findByText('Você não tem permissão para isso.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
  })

  it('the team adds an area and is told when the name is missing', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [], 'POST /building/areas': () => ({ status: 201, body: area }) })
    const user = userEvent.setup()
    renderAt('/areas')

    expect(await screen.findByText('Nenhuma área comum ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Adicionar área' }))
    await user.click(await screen.findByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Informe o nome da área.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome'), 'Coliving')
    await user.type(screen.getByLabelText('Horário'), 'Das 8h às 22h')
    await user.type(screen.getByLabelText('Capacidade'), '20')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'Coliving', hours: 'Das 8h às 22h', capacity: 20, needsBooking: false, rules: '', booking: { mode: 'None', period: 'Day', shifts: [], link: '', notes: '', needsApproval: true, maxPerMonth: null } }))
  })
})

describe('how an area is booked', () => {
  const court = { id: 'a2', name: 'Quadra', hours: '', capacity: null, needsBooking: true, rules: '', photos: [],
    booking: { mode: 'Elsewhere', period: 'Day', shifts: [], link: 'https://portal.exemplo.test/reservas', notes: 'Entre com o CPF.' } }

  it('the card links to where the booking is made', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [court] })
    renderAt('/areas')

    expect(await screen.findByRole('link', { name: 'Reservar em outro site' })).toHaveAttribute('href', 'https://portal.exemplo.test/reservas')
    expect(screen.getByText('Entre com o CPF.')).toBeInTheDocument()
  })

  it('the team sets shifts for a booking made with it', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [court], 'PUT /building/areas/a2': court })
    const user = userEvent.setup()
    renderAt('/areas/a2')

    expect(await screen.findByLabelText('Endereço da reserva')).toHaveValue('https://portal.exemplo.test/reservas')
    await user.click(screen.getByRole('radio', { name: 'Reserva com a administração' }))
    expect(screen.queryByLabelText('Endereço da reserva')).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Uma reserva vale um turno' }))
    await user.type(screen.getByLabelText('Nome do turno 1'), 'Noite')
    await user.type(screen.getByLabelText('Início do turno 1'), '19:00')
    await user.type(screen.getByLabelText('Fim do turno 1'), '23:00')
    await user.click(screen.getByRole('button', { name: 'Adicionar turno' }))
    expect(screen.getByLabelText('Nome do turno 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover turno 2' }))
    await user.type(screen.getByLabelText('Limite por pessoa no mês'), '2x')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      needsBooking: true, booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: 'Entre com o CPF.', maxPerMonth: 2 },
    }))
  })
})

describe('bookings', () => {
  const hall = { id: 'a3', name: 'Salão', hours: '', capacity: null, needsBooking: true, rules: '', photos: [],
    booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Tarde', start: '13:00', end: '18:00' }, { name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: '', needsApproval: true } }
  const booking = { id: 'r1', areaId: 'a3', areaName: 'Salão', userId: 'u9', date: '2027-01-16', shift: 'Noite', shiftHours: '19:00-23:00', note: 'Aniversário.', status: 'Pending', answer: '', createdAt: '2026-12-08T18:00:00Z', mine: false }

  it('a resident asks for a shift that is free and sees their bookings', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /building/areas': [hall], 'GET /building/reservations': [{ ...booking, mine: true, status: 'Confirmed' }],
      'GET /building/areas/a3/taken': [{ date: '2027-01-16', shift: 'Noite' }], 'POST /building/reservations': () => ({ status: 201, body: { ...booking, id: 'r2', shift: 'Tarde', mine: true } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('Confirmada')).toBeInTheDocument()
    expect(screen.queryByText('Agenda')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    expect(await screen.findByText('Escolha o dia e, quando a área tem turnos, o turno.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2027-01-16' } })
    await waitFor(() => expect(screen.getByRole('option', { name: /Noite/ })).toBeDisabled())
    await user.selectOptions(screen.getByLabelText('Turno'), 'Tarde')
    await user.click(screen.getByRole('button', { name: 'Reservar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: '2027-01-16', shift: 'Tarde', note: '' }))
    expect(await screen.findByText('Reserva pedida. A administração vai confirmar.')).toBeInTheDocument()
  })

  it('the team confirms and refuses what waits', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/reservations': [booking], 'GET /building/areas/a3/taken': [], 'GET /members': [], 'GET /building/draws': [],
      'PUT /building/reservations/r1/confirm': booking, 'PUT /building/reservations/r1/refuse': booking,
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('Aniversário.')).toBeInTheDocument()
    expect(screen.getByText('Dia livre: sem reserva e sem pedido.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Confirmar Salão/ }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/reservations/r1/confirm')).toBe(true))

    await user.type(screen.getByLabelText(/^Motivo para Salão/), 'Dia de obra.')
    await user.click(screen.getByRole('button', { name: /^Recusar Salão/ }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/reservations/r1/refuse')?.body).toEqual({ reason: 'Dia de obra.' }))
  })

  it('the team sees on the calendar what each day holds and marks a day for a draw', async () => {
    signIn()
    // today comes from the top of the file
    const first = { ...booking, date: today }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/areas/a3/taken': [], 'GET /members': [], 'GET /building/draws': [],
      'GET /building/reservations': [first, { ...first, id: 'r2', userId: 'u8' }, { ...first, id: 'r3', shift: 'Tarde', shiftHours: '13:00-18:00', status: 'Confirmed' }, { ...first, id: 'r4', shift: 'Tarde', status: 'Cancelled' }],
      'POST /building/draws': () => ({ status: 201, body: { id: 'd1', areaId: 'a3', areaName: 'Salão', date: today, title: 'Festa', open: true, entries: null } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    const cell = await screen.findByRole('button', { name: `${fullDate(today)}: 1 conflito, 1 confirmada, 2 aguardando` })
    expect(cell).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('Mais 1 pedido para o mesmo horário. Confirmar um recusa o outro.')).toHaveLength(4)
    expect(within(screen.getByRole('region', { name: 'Dia escolhido' })).getAllByRole('heading', { name: 'Salão' })).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'Marcar este dia para sorteio' }))
    await user.click(screen.getByRole('button', { name: 'Marcar sorteio' }))
    expect(await screen.findByText('Informe que data é essa.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Que data é essa'), 'Festa')
    await user.click(screen.getByRole('button', { name: 'Marcar sorteio' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/draws' && c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: today, title: 'Festa' }))

    await user.click(screen.getByRole('button', { name: 'Mês seguinte' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(screen.getByRole('button', { name: `${fullDate(today)}: 1 conflito, 1 confirmada, 2 aguardando` })).toBeInTheDocument()
  })

  it('a day given by a draw is not confirmed by hand, and the team runs the draw after being told it cannot be undone', async () => {
    signIn()
    // today comes from the top of the file
    const first = { ...booking, date: today }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/areas/a3/taken': [], 'GET /members': [],
      'GET /building/reservations': [first, { ...first, id: 'r2', userId: 'u8' }],
      'GET /building/draws': [{ id: 'd1', areaId: 'a3', areaName: 'Salão', date: today, title: 'Réveillon', open: true, entries: 2 }],
      'PUT /building/draws/d1/run': [], 'PUT /building/draws/d1/remove': () => ({ status: 204, body: null }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByRole('button', { name: `${fullDate(today)}: sorteio: Réveillon, 2 aguardando` })).toBeInTheDocument()
    expect(screen.getByText('Salão · 2 pedidos no sorteio')).toBeInTheDocument()
    expect(screen.getAllByText('Aguarda o sorteio: Réveillon')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: /^Confirmar Salão/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Mais 1 pedido/)).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Recusar Salão/ })).toHaveLength(4)

    await user.click(screen.getByRole('button', { name: 'Fazer o sorteio de Réveillon, Salão' }))
    expect(screen.getByText(/Não dá para desfazer\.$/)).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/building/draws/d1/run')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    await user.click(screen.getByRole('button', { name: 'Fazer o sorteio de Réveillon, Salão' }))
    await user.click(screen.getByRole('button', { name: 'Sortear agora' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/draws/d1/run' && c.method === 'PUT')).toBe(true))
  })

  it('a resident is told about the draw, the limit of the month and why a request was not kept', async () => {
    signIn()
    const limited = { ...hall, booking: { ...hall.booking, maxPerMonth: 2 } }
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /building/areas': [limited],
      'GET /building/reservations': [{ ...booking, mine: true, status: 'Refused', cause: 'NotDrawn' }, { ...booking, id: 'r5', mine: true, status: 'Refused', cause: 'OtherConfirmed' }],
      'GET /building/areas/a3/taken': [{ date: '2027-01-16', shift: 'Noite', waiting: true }, { date: '2027-01-17', shift: 'Noite', waiting: true }, { date: '2027-01-17', shift: 'Tarde', waiting: false }],
      'GET /building/draws': [{ id: 'd1', areaId: 'a3', areaName: 'Salão', date: '2027-01-16', title: 'Réveillon', open: true, entries: null }],
      'POST /building/reservations': () => ({ status: 201, body: { ...booking, id: 'r2', mine: true } }),
    })
    const user = userEvent.setup()
    renderAt('/reservations')

    expect(await screen.findByText('O dia foi a sorteio e este pedido não foi sorteado.')).toBeInTheDocument()
    expect(screen.getByText('Outra reserva foi confirmada para esse horário.')).toBeInTheDocument()
    expect(screen.getByText('Cada pessoa pode ter até 2 reservas dessa área por mês.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2027-01-17' } })
    await waitFor(() => expect(screen.getByRole('option', { name: /Tarde/ })).toBeDisabled())
    expect(screen.getByRole('option', { name: /Noite/ })).toBeEnabled()
    expect(screen.queryByText(/Já existe pedido/)).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Turno'), 'Noite')
    expect(screen.getByText('Já existe pedido para esse horário. A administração escolhe qual confirmar.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '2027-01-16' } })
    expect(await screen.findByText('Esse dia é por sorteio (Réveillon). O seu pedido entra no sorteio.')).toBeInTheDocument()
    expect(screen.queryByText(/Já existe pedido/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reservar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ areaId: 'a3', date: '2027-01-16', shift: 'Noite', note: '' }))
    expect(await screen.findByText('Pedido registrado. Você será avisado do resultado do sorteio.')).toBeInTheDocument()
  })
})

describe('building information', () => {
  const internet = { id: 'i1', topic: 'internet', title: 'Internet e TV', text: 'Vivo e Claro.', updatedAt: '2026-12-08T18:00:00Z' }
  const locksmith = { id: 'i2', topic: null, title: 'Chaveiro', text: 'Na esquina, 24h.', updatedAt: '2026-12-08T18:00:00Z' }

  it('a resident sees only what was filled in and cannot change it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/info': [internet, locksmith] })
    renderAt('/info')

    expect(await screen.findByText('Vivo e Claro.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Internet e TV' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Chaveiro' })).toBeInTheDocument()
    expect(screen.queryByText('Horário de silêncio')).not.toBeInTheDocument()
    expect(screen.queryByText(/assuntos preenchidos/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar informação' })).not.toBeInTheDocument()
  })

  it('the team sees every topic with what is missing and fills one in', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/info': [internet],
      'PUT /building/info/topics/quiet_hours': { id: 'i3', topic: 'quiet_hours', title: 'Horário de silêncio', text: 'Das 22h às 8h.', updatedAt: '2026-12-08T18:00:00Z' },
    })
    const user = userEvent.setup()
    renderAt('/info')

    expect(await screen.findByText('1 de 20 assuntos preenchidos')).toBeInTheDocument()
    expect(screen.getByLabelText('Internet e TV')).toHaveValue('Vivo e Claro.')
    expect(screen.getAllByText('Falta preencher')).toHaveLength(19)
    expect(screen.getByText('Qual é o horário de silêncio?')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar Horário de silêncio' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Horário de silêncio'), 'Das 22h às 8h.')
    await user.click(screen.getByRole('button', { name: 'Salvar Horário de silêncio' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ title: 'Horário de silêncio', text: 'Das 22h às 8h.' }))
  })

  it('the team adds, and removes, an item only this building has', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/info': [locksmith],
      'POST /building/info': () => ({ status: 201, body: locksmith }), 'PUT /building/info/i2/remove': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/info')

    expect(await screen.findByText('Na esquina, 24h.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar informação' }))
    expect(await screen.findByText('Informe o título e a informação.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nova informação'), 'Farmácia')
    await user.type(screen.getByLabelText('O que informar'), 'Na quadra ao lado.')
    await user.click(screen.getByRole('button', { name: 'Adicionar informação' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Farmácia', text: 'Na quadra ao lado.' }))

    await user.click(screen.getByRole('button', { name: 'Remover Chaveiro' }))
    expect(calls.some((c) => c.path === '/building/info/i2/remove')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/info/i2/remove')).toBe(true))
  })
})

describe('documents', () => {
  it('a resident sees the documents by category with what each file is', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/documents': [document(), document({ id: 'd2', title: 'Ata de março', category: 'Minutes', contentType: 'image/jpeg', size: 340_000 })],
    })
    renderAt('/documents')

    expect(await screen.findByRole('button', { name: 'Convenção do condomínio' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Atas', 'Convenção e regimento'])
    expect(screen.getByText(/^PDF, 1,2 MB, adicionado em \d\d\/\d\d\/\d{4}$/)).toBeInTheDocument()
    expect(screen.getByText(/^Imagem, 340 kB, adicionado em /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar documento' })).not.toBeInTheDocument()
    expect(screen.queryByText('Remover')).not.toBeInTheDocument()
  })

  it('the team adds a document and is told when the file is missing', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/documents': [], 'POST /building/documents': () => ({ status: 201, body: document() }) })
    const user = userEvent.setup()
    renderAt('/documents')

    expect(await screen.findByText('Nenhum documento ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar documento' }))
    const form = screen.getByLabelText('Título').closest('form')!
    await user.click(within(form).getByRole('button', { name: 'Adicionar documento' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Escolha um arquivo.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Título'), 'Convenção do condomínio')
    await user.selectOptions(screen.getByLabelText('Categoria'), 'Convenção e regimento')
    await user.upload(screen.getByLabelText('Arquivo'), pdf('convencao.pdf'))
    expect(screen.queryByText('Escolha um arquivo.')).not.toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Adicionar documento' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ file: 'convencao.pdf' }))
    await waitFor(() => expect(screen.queryByLabelText('Título')).not.toBeInTheDocument())
  })

  it('the team sees how the reading went and lets the assistant answer from a document', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'GET /building/documents': [document({ useInAnswers: true, reading: 'Ready' }), document({ id: 'd2', title: 'Regimento interno' })],
      'PUT /building/documents/d2/answers': () => ({ status: 200, body: document({ id: 'd2', useInAnswers: true, reading: 'Waiting' }) }),
    })
    const user = userEvent.setup()
    renderAt('/documents')

    expect(await screen.findByText('A assistente responde moradores com este documento.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Deixar a assistente responder com ele' }))

    await waitFor(() => expect(calls.find((c) => c.path === '/building/documents/d2/answers')?.body).toEqual({ use: true }))
  })

  it('the team removes a document only after confirming', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/documents': [document()], 'PUT /building/documents/d1/remove': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/documents')

    await user.click(await screen.findByRole('button', { name: 'Remover Convenção do condomínio' }))
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Remover documento' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/documents/d1/remove')).toBe(true))
  })
})

describe('building on the home screen', () => {
  it('shows the latest three notices and how the obligations stand', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /my/units': [],
      'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização'), notice('n3', 'Assembleia'), notice('n4', 'Aviso antigo')],
      'GET /building/obligations': obligations([obligation()], { open: 5, overdue: 2, dueSoon: 0 }),
    })
    renderAt('/')

    expect(await screen.findByText('Falta de água')).toBeInTheDocument()
    expect(screen.getByText('Assembleia')).toBeInTheDocument()
    expect(screen.queryByText('Aviso antigo')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver todos os avisos' })).toHaveAttribute('href', '/notices')
    expect(await screen.findByText('2 obrigações vencidas.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver obrigações' })).toHaveAttribute('href', '/obligations')
    for (const [name, href] of [['Avisos', '/notices'], ['Obrigações', '/obligations'], ['Documentos', '/documents']] as const)
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
  })

  it('shows no notices card when there is none', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /building/notices': [], 'GET /building/obligations': obligations([], { overdue: 0, dueSoon: 0 }) })
    renderAt('/')

    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ver todos os avisos' })).not.toBeInTheDocument()
  })
})
