import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contract, Obligations, Procurement, Statement, Survey, TicketSummary, Visit, Visits } from '../../../api/types'
import { currentMonth, shiftMonth, todayISO } from '../../../lib/dates'
import { contractTerms, fakeApi, me, renderAt, signIn } from '../../../test/server'

const today = todayISO()
const month = currentMonth()

function visit(overrides: Partial<Visit> = {}): Visit {
  return { id: 'v1', date: '2026-12-08', notes: 'Portão da garagem com ruído.', recordedAt: '2026-12-08T18:00:00Z', voidReason: null, photos: [], ...overrides }
}

function visits(items: Visit[], overrides: Partial<Visits> = {}): Visits {
  return {
    month, kept: 1, missed: 1, keptPercent: 50, required: 1, period: 'Week', monthVisits: 1, items,
    weeks: [
      { start: '2026-12-07', end: '2026-12-13', state: 'Kept', visits: 1 },
      { start: '2026-12-14', end: '2026-12-20', state: 'Missed', visits: 0 },
      { start: '2026-12-21', end: '2026-12-27', state: 'Running', visits: 0 },
      { start: '2026-12-28', end: '2027-01-03', state: 'Upcoming', visits: 0 },
    ],
    ...overrides,
  }
}

function survey(overrides: Partial<Survey> = {}): Survey {
  return { id: 's1', title: 'Pesquisa de dezembro', openedAt: '2026-12-01T12:00:00Z', closedAt: null, answers: 0, myScore: null, myComment: null, result: null, ...overrides }
}

const result = { averageTenths: 40, satisfiedPercent: 66, counts: [0, 0, 1, 1, 1] }
const png = (name: string) => new File(['png'], name, { type: 'image/png' })

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
})

describe('visits', () => {
  it('a resident sees how each week stands and the visits with their photos, and changes nothing', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'),
      'GET /service/visits': visits([
        visit({ photos: [{ id: 'p1', fileName: 'portao.jpg', contentType: 'image/jpeg', size: 300_000 }] }),
        visit({ id: 'v2', date: '2026-12-09', notes: 'Registro repetido.', voidReason: 'Lançada em dobro.', photos: [{ id: 'p2', fileName: 'x.jpg', contentType: 'image/jpeg', size: 1 }] }),
      ]),
      'GET /service/visits/v1/photos/p1': { any: 'bytes' },
    })
    renderAt('/visits')

    expect(await screen.findByText('1 de 2 semanas com visita (50%).')).toBeInTheDocument()
    expect(screen.getByText('1 semana sem visita.')).toBeInTheDocument()
    const weeks = within(screen.getByRole('heading', { name: 'Semanas do mês' }).closest('section')!).getAllByRole('listitem')
    expect(weeks.map((w) => w.textContent)).toEqual([
      '07/12 a 13/12Visitado', '14/12 a 20/12Sem visita', '21/12 a 27/12Semana atual, ainda sem visita', '28/12 a 03/01Ainda não começou',
    ])

    expect(screen.getByRole('heading', { name: 'Visita de 08/12/2026' })).toBeInTheDocument()
    expect(screen.getByText('Portão da garagem com ruído.')).toBeInTheDocument()
    const photo = await screen.findByRole('img', { name: 'Foto 1 da visita de 08/12/2026' })
    expect(photo).toHaveAttribute('src', 'blob:photo')
    expect(photo.closest('a')).toHaveAttribute('target', '_blank')
    expect(screen.getByText('Cancelado: Lançada em dobro.')).toBeInTheDocument()
    // The photo of a cancelled visit is not even fetched.
    expect(calls.some((c) => c.path.endsWith('/photos/p2'))).toBe(false)

    expect(screen.queryByRole('button', { name: 'Registrar visita' })).not.toBeInTheDocument()
    expect(screen.queryByText('Adicionar fotos')).not.toBeInTheDocument()
    expect(screen.queryByText('Cancelar visita')).not.toBeInTheDocument()
  })

  it('says when no week was judged and when a photo cannot be loaded', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /service/visits': visits([visit({ photos: [{ id: 'p1', fileName: 'a.jpg', contentType: 'image/jpeg', size: 1 }] })], { kept: 0, missed: 0, keptPercent: null }),
    })
    renderAt('/visits')

    expect(await screen.findByText('Nenhuma semana foi avaliada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Foto indisponível')).toBeInTheDocument()
  })

  it('asks for another month when the reader goes back, and never goes past the current one', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /service/visits': visits([]) })
    const user = userEvent.setup()
    renderAt('/visits')

    expect(await screen.findByText('Nenhuma visita registrada nestas semanas.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    await waitFor(() => expect(calls.map((c) => c.path)).toContain(`/service/visits?month=${shiftMonth(month, -1)}`))
    expect(calls.map((c) => c.path)).toContain(`/service/visits?month=${month}`)
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled()
  })

  it('the team records a visit and its photos go up one at a time afterwards', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /service/visits': visits([]),
      'POST /service/visits': () => ({ status: 201, body: visit({ id: 'v9' }) }),
      'POST /service/visits/v9/photos': () => ({ status: 201, body: { id: 'p1', fileName: 'a.png', contentType: 'image/png', size: 3 } }),
    })
    const user = userEvent.setup()
    renderAt('/visits')

    await user.click(await screen.findByRole('button', { name: 'Registrar visita' }))
    expect(screen.getByLabelText('Dia da visita')).toHaveValue(today)
    await user.click(screen.getByRole('button', { name: 'Salvar visita' }))
    expect(await screen.findByText('Escreva o que foi visto na visita.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('O que foi visto'), 'Ronda completa.')
    await user.upload(screen.getByLabelText('Fotos (opcional)'), [png('a.png'), png('b.png')])
    await user.click(screen.getByRole('button', { name: 'Salvar visita' }))

    await waitFor(() => expect(calls.filter((c) => c.method === 'POST').map((c) => [c.path, c.body])).toEqual([
      ['/service/visits', { date: today, notes: 'Ronda completa.' }],
      ['/service/visits/v9/photos', { file: 'a.png' }],
      ['/service/visits/v9/photos', { file: 'b.png' }],
    ]))
    await waitFor(() => expect(screen.queryByLabelText('O que foi visto')).not.toBeInTheDocument())
  })

  it('a photo that fails does not undo the visit, and the team is told to send it again', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /service/visits': visits([]),
      'POST /service/visits': () => ({ status: 201, body: visit({ id: 'v9' }) }),
      'POST /service/visits/v9/photos': () => ({ status: 400, body: { title: 'Envie uma imagem JPG, PNG ou WebP.', error_code: 'service.photo_type_not_allowed' } }),
    })
    const user = userEvent.setup()
    renderAt('/visits')

    await user.click(await screen.findByRole('button', { name: 'Registrar visita' }))
    await user.type(screen.getByLabelText('O que foi visto'), 'Ronda completa.')
    await user.upload(screen.getByLabelText('Fotos (opcional)'), png('a.png'))
    await user.click(screen.getByRole('button', { name: 'Salvar visita' }))

    expect(await screen.findByRole('heading', { name: 'Visita registrada' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('1 foto não foi enviada. Tente de novo em "Adicionar fotos".')
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('heading', { name: 'Visita registrada' })).not.toBeInTheDocument()
  })

  it('says when the visit itself is refused and keeps what was typed', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /service/visits': visits([]),
      'POST /service/visits': () => ({ status: 400, body: { title: 'A data não pode ser no futuro.', error_code: 'service.date_in_future' } }),
    })
    const user = userEvent.setup()
    renderAt('/visits')

    await user.click(await screen.findByRole('button', { name: 'Registrar visita' }))
    await user.type(screen.getByLabelText('O que foi visto'), 'Ronda completa.')
    await user.click(screen.getByRole('button', { name: 'Salvar visita' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A data não pode ser no futuro.')
    expect(screen.getByLabelText('O que foi visto')).toHaveValue('Ronda completa.')
  })

  it('the team adds photos to a visit, up to the room that is left', async () => {
    signIn()
    const seven = Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, fileName: 'x.jpg', contentType: 'image/jpeg', size: 1 }))
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /service/visits': visits([visit({ photos: seven })]),
      'POST /service/visits/v1/photos': () => ({ status: 201, body: seven[0] }),
    })
    const user = userEvent.setup()
    renderAt('/visits')

    await user.click(await screen.findByRole('button', { name: 'Adicionar fotos' }))
    expect(screen.getByText('Até 1 foto. Ela é reduzida antes do envio.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enviar fotos' })).toBeDisabled()
    await user.upload(screen.getByLabelText('Fotos (opcional)'), [png('a.png'), png('b.png')])
    expect(screen.getByText('Só 1 foto será enviada.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enviar fotos' }))

    await waitFor(() => expect(calls.filter((c) => c.method === 'POST').map((c) => c.body)).toEqual([{ file: 'a.png' }]))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Enviar fotos' })).not.toBeInTheDocument())
  })

  it('a visit with eight photos takes no more', async () => {
    signIn()
    const eight = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, fileName: 'x.jpg', contentType: 'image/jpeg', size: 1 }))
    fakeApi({ 'GET /me': me('Staff'), 'GET /service/visits': visits([visit({ photos: eight })]) })
    renderAt('/visits')

    expect(await screen.findByRole('button', { name: 'Cancelar visita' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar fotos' })).not.toBeInTheDocument()
  })

  it('the team cancels a visit only with a reason', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /service/visits': visits([visit()]),
      'PUT /service/visits/v1/void': () => ({ body: visit({ voidReason: 'Prédio errado.' }) }),
    })
    const user = userEvent.setup()
    renderAt('/visits')

    await user.click(await screen.findByRole('button', { name: 'Cancelar visita' }))
    const form = screen.getByLabelText('Por que esta visita está sendo cancelada').closest('form')!
    await user.click(within(form).getByRole('button', { name: 'Cancelar visita' }))
    expect(await screen.findByText('Informe o motivo.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.type(screen.getByLabelText('Por que esta visita está sendo cancelada'), 'Prédio errado.')
    await user.click(within(form).getByRole('button', { name: 'Cancelar visita' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ reason: 'Prédio errado.' }))
    await waitFor(() => expect(screen.queryByLabelText('Por que esta visita está sendo cancelada')).not.toBeInTheDocument())
  })
})

describe('survey', () => {
  it('a resident answers the open survey with a score and a comment', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /service/surveys': [survey({ answers: 3 })],
      'PUT /service/surveys/s1/answer': () => ({ body: survey({ myScore: 4 }) }),
    })
    const user = userEvent.setup()
    renderAt('/survey')

    expect(await screen.findByRole('heading', { name: 'Pesquisa de dezembro' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Quanto você está satisfeito com a gestão do prédio?' })).toBeInTheDocument()
    expect(screen.getAllByRole('radio').map((r) => r.closest('label')!.textContent)).toEqual([
      '1Muito insatisfeito', '2Insatisfeito', '3Neutro', '4Satisfeito', '5Muito satisfeito',
    ])
    await user.click(screen.getByRole('button', { name: 'Enviar resposta' }))
    expect(await screen.findByText('Escolha uma nota.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('radio', { name: /Satisfeito$/ }))
    expect(screen.queryByText('Escolha uma nota.')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Comentário (opcional)'), 'Melhorou.')
    await user.click(screen.getByRole('button', { name: 'Enviar resposta' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ score: 4, comment: 'Melhorou.' }))
    expect(await screen.findByText('Resposta registrada. Obrigado.')).toBeInTheDocument()
    // The partial result is not shown to who answers.
    expect(screen.queryByText(/satisfeitos/)).not.toBeInTheDocument()
    expect(screen.queryByText('Ver comentários')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir pesquisa' })).not.toBeInTheDocument()
  })

  it('a resident who already answered finds the answer and can change it', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /service/surveys': [survey({ myScore: 2, myComment: 'Demora.' })],
      'PUT /service/surveys/s1/answer': () => ({ status: 409, body: { title: 'Esta pesquisa está encerrada.', error_code: 'service.survey_closed' } }),
    })
    const user = userEvent.setup()
    renderAt('/survey')

    expect(await screen.findByText('Você respondeu 2. Pode mudar enquanto a pesquisa estiver aberta.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^2/ })).toBeChecked()
    expect(screen.getByLabelText('Comentário (opcional)')).toHaveValue('Demora.')
    await user.click(screen.getByRole('radio', { name: /^5/ }))
    await user.click(screen.getByRole('button', { name: 'Mudar resposta' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ score: 5, comment: 'Demora.' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta pesquisa está encerrada.')
  })

  it('everyone sees the result of a closed survey, without the comments', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /service/surveys': [
        survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, myScore: 5, result }),
        survey({ id: 's0', title: 'Pesquisa de novembro', openedAt: '2026-11-01T12:00:00Z', closedAt: '2026-11-10T12:00:00Z', result: { averageTenths: null, satisfiedPercent: null, counts: [0, 0, 0, 0, 0] } }),
      ],
    })
    renderAt('/survey')

    const card = (await screen.findByRole('heading', { name: 'Pesquisa de dezembro' })).closest('section')!
    expect(within(card).getByText('De 01/12/2026 a 15/12/2026')).toBeInTheDocument()
    expect(within(card).getByText('4,0')).toBeInTheDocument()
    expect(within(card).getByText('de 5, com 3 respostas')).toBeInTheDocument()
    expect(within(card).getByText('66% satisfeitos (nota 4 ou 5).')).toBeInTheDocument()
    expect(within(card).getAllByRole('row').map((r) => r.textContent)).toEqual([
      '5 · Muito satisfeito1', '4 · Satisfeito1', '3 · Neutro1', '2 · Insatisfeito0', '1 · Muito insatisfeito0',
    ])
    expect(within(card).getByText('Sua resposta: 5.')).toBeInTheDocument()
    expect(within(screen.getByRole('heading', { name: 'Pesquisa de novembro' }).closest('section')!).getByText('Ninguém respondeu.')).toBeInTheDocument()
    expect(screen.getByText('Não há pesquisa aberta no momento.')).toBeInTheDocument()
    expect(screen.queryByText('Ver comentários')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('the team follows the open survey, reads the comments without names and closes it after confirming', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /service/surveys': [survey({ answers: 3, result })],
      'GET /service/surveys/s1/comments': [{ score: 3, comment: 'Portaria confusa.' }, { score: 4, comment: 'Melhorou.' }],
      'PUT /service/surveys/s1/close': () => ({ body: survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, result }) }),
    })
    const user = userEvent.setup()
    renderAt('/survey')

    expect(await screen.findByText('Aberta desde 01/12/2026. Os moradores só veem o resultado depois que a pesquisa for encerrada.')).toBeInTheDocument()
    expect(screen.getByText('4,0')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir pesquisa' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.endsWith('/comments'))).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Ver comentários' }))
    const comments = within(await screen.findByRole('region', { name: 'Comentários' }))
    expect((await comments.findAllByRole('listitem')).map((c) => c.textContent)).toEqual(['3Portaria confusa.', '4Melhorou.'])
    expect(comments.getByLabelText('Nota 3')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Encerrar pesquisa' }))
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    await user.click(screen.getByRole('button', { name: 'Encerrar pesquisa' }))
    await user.click(screen.getByRole('button', { name: 'Encerrar agora' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/service/surveys/s1/close')).toBe(true))
  })

  it('the team opens a survey when none is open', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /service/surveys': [], 'POST /service/surveys': () => ({ status: 201, body: survey() }) })
    const user = userEvent.setup()
    renderAt('/survey')

    expect(await screen.findByText('Nenhuma pesquisa foi aberta ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abrir pesquisa' }))
    await user.click(screen.getByRole('button', { name: 'Abrir para o prédio' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Título'), 'Pesquisa de dezembro')
    await user.click(screen.getByRole('button', { name: 'Abrir para o prédio' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Pesquisa de dezembro' }))
    await waitFor(() => expect(screen.queryByLabelText('Título')).not.toBeInTheDocument())
  })
})

describe('commitments', () => {
  const summary: TicketSummary = { month, targetHours: 4, opened: 12, onTime: 9, late: 0, running: 2, overdue: 1, onTimePercent: 90 }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 4, withReceipt: 3, receiptPercent: 75, accounts: [], entries: [] }
  const obligations: Obligations = { open: 5, overdue: 2, dueSoon: 1, items: [] }
  const numbers = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.closest('section')?.querySelector('b')?.textContent ?? null)

  it('shows each promise with its number for the month and how things stand today', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement,
      'GET /service/visits': visits([], { kept: 2, missed: 1, keptPercent: 66 }), 'GET /building/obligations': obligations, 'GET /service/contract': contractTerms(),
      'GET /service/surveys': [survey({ id: 's2', title: 'Pesquisa de janeiro' }), survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, result })],
    })
    renderAt('/commitments')

    expect(await screen.findByText('9 de 10 chamados respondidos em até 4 horas úteis.')).toBeInTheDocument()
    expect(await screen.findByText('3 de 4 despesas com comprovante (75%).')).toBeInTheDocument()
    expect(await screen.findByText('2 de 3 semanas com visita (66%).')).toBeInTheDocument()
    expect(await screen.findByText('2 obrigações vencidas.')).toBeInTheDocument()
    expect(await screen.findByText('66% satisfeitos em "Pesquisa de dezembro", com 3 respostas.')).toBeInTheDocument()
    expect(screen.getByText('1 atrasado sem resposta.')).toBeInTheDocument()
    expect(numbers()).toEqual(['90%', '75%', '66%', null, '2', '4,0'])
    expect(screen.getByText('vencidas')).toBeInTheDocument()
    expect(screen.getByText('de 5')).toBeInTheDocument()
    for (const [name, href] of [['Ver chamados ›', '/tickets'], ['Ver contas ›', '/accounts'], ['Ver visitas ›', '/visits'], ['Ver obrigações ›', '/obligations'], ['Ver pesquisas ›', '/survey']] as const)
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
    expect(screen.getByRole('link', { name: 'Compromissos' })).toHaveAttribute('href', '/commitments')
  })

  it('shows a dash where there is nothing to measure yet', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /tickets/summary': { ...summary, onTime: 0, overdue: 0, onTimePercent: null },
      'GET /finance/statement': { ...statement, expenses: 0, withReceipt: 0, receiptPercent: null },
      'GET /service/visits': visits([], { kept: 0, missed: 0, keptPercent: null }),
      'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [survey()], 'GET /service/contract': contractTerms(),
    })
    renderAt('/commitments')

    expect(await screen.findByText('Nenhum chamado chegou ao prazo neste mês.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma despesa neste mês.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma semana foi avaliada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(await screen.findByText('Nenhuma pesquisa encerrada ainda.')).toBeInTheDocument()
    expect(numbers()).toEqual(['—', '—', '—', null, '0', '—'])
  })

  it('asks the three monthly numbers again for the month the reader picks', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
      'GET /building/obligations': obligations, 'GET /service/surveys': [], 'GET /service/contract': contractTerms(),
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    await screen.findByText('3 de 4 despesas com comprovante (75%).')
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))

    const previous = shiftMonth(month, -1)
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([
      `/tickets/summary?month=${previous}`, `/finance/statement?month=${previous}`, `/service/visits?month=${previous}`,
    ])))
  })
})

describe('contract', () => {
  const summary: TicketSummary = { month, targetHours: 8, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] }
  const contract: Contract = contractTerms({ responseHours: 8, requiredQuotes: 2, updatedAt: '2026-12-01T12:00:00Z' })
  const routes = (role: 'Resident' | 'Staff' | 'Manager') => ({
    'GET /me': me(role), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [], 'GET /service/contract': contract,
  })
  const promised = () => within(screen.getByText('O que foi prometido').closest('div')!.parentElement!).getAllByRole('listitem').map((li) => li.textContent)

  it('everyone reads what was promised, with the numbers of the contract', async () => {
    signIn()
    fakeApi(routes('Resident'))
    renderAt('/commitments')

    await screen.findByText('Responder todo chamado em até 8 horas úteis')
    expect(promised()).toEqual([
      'Responder todo chamado em até 8 horas úteis', 'Visitar o prédio toda semana', 'Mostrar o comprovante de toda despesa',
      'Levantar 2 orçamentos em cada contratação', 'Manter as obrigações do prédio em dia',
    ])
    expect(screen.getByRole('heading', { name: 'Resposta em 8 horas úteis' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Alterar o contrato' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Abrir o relatório do mês ›' })).toHaveAttribute('href', '/report')
  })

  it('the team does not change the contract', async () => {
    signIn()
    fakeApi(routes('Staff'))
    renderAt('/commitments')

    await screen.findByText('Responder todo chamado em até 8 horas úteis')
    expect(screen.queryByRole('button', { name: 'Alterar o contrato' })).not.toBeInTheDocument()
  })

  it('the manager changes the two numbers and the screen shows the new terms', async () => {
    signIn()
    let current = contract
    const calls = fakeApi({
      ...routes('Manager'),
      'GET /service/contract': () => ({ body: current }),
      'PUT /service/contract': (body) => { current = { ...(body as Contract), custom: [], updatedAt: '2026-12-08T12:00:00Z' }; return { body: current } },
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    const hours = screen.getByLabelText('Horas úteis para responder um chamado')
    const quotes = screen.getByLabelText('Orçamentos em cada contratação')
    expect([hours, quotes].map((i) => (i as HTMLInputElement).value)).toEqual(['8', '2'])

    await user.clear(hours)
    await user.type(hours, '2')
    await user.clear(quotes)
    await user.type(quotes, '3')
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('Responder todo chamado em até 2 horas úteis')).toBeInTheDocument()
    expect(screen.getByText('Levantar 3 orçamentos em cada contratação')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ path: '/service/contract', body: { responseHours: 2, requiredQuotes: 3 } })
    expect(screen.queryByRole('button', { name: 'Salvar contrato' })).not.toBeInTheDocument()
  })

  it('numbers out of range are refused before anything is sent, and cancelling changes nothing', async () => {
    signIn()
    const calls = fakeApi(routes('Manager'))
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.clear(screen.getByLabelText('Horas úteis para responder um chamado'))
    await user.type(screen.getByLabelText('Horas úteis para responder um chamado'), '73')
    await user.clear(screen.getByLabelText('Orçamentos em cada contratação'))
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('Informe um número de 1 a 72.')).toBeInTheDocument()
    expect(screen.getByText('Informe um número de 1 a 5.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText('Responder todo chamado em até 8 horas úteis')).toBeInTheDocument()
  })

  it('shows what the server refused and keeps the form open', async () => {
    signIn()
    fakeApi({ ...routes('Manager'), 'PUT /service/contract': () => ({ status: 400, body: { title: 'O prazo de resposta deve ficar entre 1 e 72 horas úteis.', error_code: 'service.invalid_response_hours' } }) })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('O prazo de resposta deve ficar entre 1 e 72 horas úteis.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar contrato' })).toBeInTheDocument()
  })
})

describe('contract as a list of the building', () => {
  const summary: TicketSummary = { month, targetHours: 4, opened: 0, onTime: 0, late: 0, running: 0, overdue: 0, onTimePercent: null }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 0, withReceipt: 0, receiptPercent: null, accounts: [], entries: [] }
  const written = [{ id: 'c1', text: 'Reunião mensal com o conselho', kept: true }, { id: 'c2', text: 'Plantão no sábado', kept: null }]
  const routes = (role: 'Resident' | 'Staff' | 'Manager', contract: Contract) => ({
    'GET /me': me(role), 'GET /tickets/summary': summary, 'GET /finance/statement': statement, 'GET /service/visits': visits([]),
    'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [], 'GET /service/contract': contract,
  })
  const promised = () => within(screen.getByText('O que foi prometido').closest('div')!.parentElement!).getAllByRole('listitem').map((li) => li.textContent)
  const cards = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)

  it('shows only what this building was promised and asks nothing about the rest', async () => {
    signIn()
    const calls = fakeApi(routes('Resident', contractTerms({ responseEnabled: false, receiptsEnabled: false, obligationsEnabled: false, visitsCount: 2, visitsPeriod: 'Month', custom: written })))
    renderAt('/commitments')

    await screen.findByText('Fazer 2 visitas ao prédio todo mês')
    expect(promised()).toEqual(['Fazer 2 visitas ao prédio todo mês', 'Levantar 3 orçamentos em cada contratação', 'Reunião mensal com o conselho', 'Plantão no sábado'])
    expect(cards()).toEqual(['2 visitas por mês', 'Outros compromissos do contrato', 'Como está hoje', 'Satisfação dos moradores'])
    const paths = calls.map((c) => c.path)
    expect(paths.some((p) => p.startsWith('/tickets/summary') || p.startsWith('/finance/statement') || p.startsWith('/building/obligations'))).toBe(false)
  })

  it('says a monthly visit promise in visits made, not in weeks', async () => {
    signIn()
    fakeApi({
      ...routes('Resident', contractTerms({ visitsCount: 2, visitsPeriod: 'Month' })),
      'GET /service/visits': visits([], { kept: 0, missed: 1, keptPercent: 50, required: 2, period: 'Month', monthVisits: 1 }),
    })
    renderAt('/commitments')

    expect(await screen.findByText('1 de 2 visitas feitas no mês.')).toBeInTheDocument()
    expect(screen.getByText('O mês terminou sem as visitas prometidas.')).toBeInTheDocument()
  })

  it('a contract without commitments says so', async () => {
    signIn()
    fakeApi(routes('Resident', contractTerms({ responseEnabled: false, visitsEnabled: false, receiptsEnabled: false, quotesEnabled: false, obligationsEnabled: false })))
    renderAt('/commitments')

    expect(await screen.findByText('Este contrato ainda não tem compromissos.')).toBeInTheDocument()
    expect(cards()).toEqual(['Como está hoje', 'Satisfação dos moradores'])
  })

  it('everyone reads how each written commitment was marked, and only the manager marks', async () => {
    signIn()
    fakeApi(routes('Staff', contractTerms({ custom: written })))
    renderAt('/commitments')

    const section = (await screen.findByRole('heading', { name: 'Outros compromissos do contrato' })).closest('section')!
    expect(within(section).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Reunião mensal com o conselhoCumprido', 'Plantão no sábadoSem marcação'])
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
  })

  it('the manager marks a written commitment for the month on screen and takes the mark back', async () => {
    signIn()
    let current = contractTerms({ custom: written })
    const set = (id: string, body: unknown) => {
      current = { ...current, custom: current.custom.map((c) => (c.id === id ? { ...c, kept: (body as { kept: boolean | null }).kept } : c)) }
      return { body: current }
    }
    const calls = fakeApi({
      ...routes('Manager', current),
      'GET /service/contract': () => ({ body: current }),
      [`PUT /service/commitments/c2/marks/${month}`]: (body) => set('c2', body),
      [`PUT /service/commitments/c1/marks/${month}`]: (body) => set('c1', body),
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Marcar "Plantão no sábado" como não cumprido' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Marcar "Plantão no sábado" como não cumprido' })).toHaveAttribute('aria-pressed', 'true'))
    expect(screen.getByText('Não cumprido')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Marcar "Reunião mensal com o conselho" como cumprido' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Marcar "Reunião mensal com o conselho" como cumprido' })).toHaveAttribute('aria-pressed', 'false'))
    expect(calls.filter((c) => c.method === 'PUT').map((c) => [c.path, c.body])).toEqual([
      [`/service/commitments/c2/marks/${month}`, { kept: false }], [`/service/commitments/c1/marks/${month}`, { kept: null }],
    ])
  })

  it('the manager turns commitments off, changes the visits and rewrites the written list in one save', async () => {
    signIn()
    const calls = fakeApi({ ...routes('Manager', contractTerms({ custom: written })), 'PUT /service/contract': () => ({ body: contractTerms() }) })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar o comprovante de toda despesa' }))
    await user.click(screen.getByRole('checkbox', { name: 'Levantar orçamentos em cada contratação' }))
    await user.clear(screen.getByLabelText('Número de visitas'))
    await user.type(screen.getByLabelText('Número de visitas'), '2')
    await user.selectOptions(screen.getByLabelText('Visitas contadas por'), 'Mês')
    await user.click(screen.getByRole('button', { name: 'Remover o compromisso 1' }))
    await user.clear(screen.getByLabelText('Compromisso 1'))
    await user.type(screen.getByLabelText('Compromisso 1'), 'Plantão no domingo')
    await user.click(screen.getByRole('button', { name: 'Adicionar compromisso' }))
    await user.type(screen.getByLabelText('Compromisso 2'), 'Relatório até o dia 10')
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      responseEnabled: true, responseHours: 4, visitsEnabled: true, visitsCount: 2, visitsPeriod: 'Month', receiptsEnabled: false,
      quotesEnabled: false, requiredQuotes: 3, obligationsEnabled: true,
      custom: [{ id: 'c2', text: 'Plantão no domingo' }, { text: 'Relatório até o dia 10' }],
    }))
  })

  it('refuses an empty written commitment and more than seven visits a week before sending', async () => {
    signIn()
    const calls = fakeApi(routes('Manager', contractTerms()))
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Alterar o contrato' }))
    await user.clear(screen.getByLabelText('Número de visitas'))
    await user.type(screen.getByLabelText('Número de visitas'), '8')
    await user.click(screen.getByRole('button', { name: 'Adicionar compromisso' }))
    await user.click(screen.getByRole('button', { name: 'Salvar contrato' }))

    expect(await screen.findByText('Escreva o compromisso.')).toBeInTheDocument()
    expect(screen.getByText('Informe um número de 1 a 7.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
  })

  it('the report brings the written commitments and leaves out what was not promised', async () => {
    signIn()
    fakeApi({ ...routes('Resident', contractTerms({ responseEnabled: false, quotesEnabled: false, custom: written })), 'GET /finance/procurements': [] })
    renderAt('/report')

    await screen.findByText('1 de 2 compromissos cumpridos no mês.')
    expect(screen.getAllByRole('row').slice(1).map((r) => [r.children[0]?.textContent, r.children[2]?.textContent])).toEqual([
      ['Visitar o prédio toda semana', 'Não cumprido'], ['Mostrar o comprovante de toda despesa', 'Sem o que medir'],
      ['Manter as obrigações do prédio em dia', 'Sem o que medir'], ['Reunião mensal com o conselho', 'Cumprido'], ['Plantão no sábado', 'Sem o que medir'],
    ])
  })
})

describe('service report', () => {
  const contract: Contract = contractTerms()
  const summary: TicketSummary = { month, targetHours: 4, opened: 12, onTime: 9, late: 0, running: 2, overdue: 1, onTimePercent: 90 }
  const statement: Statement = { month, incomeCents: 0, expenseCents: 0, resultCents: 0, expenses: 4, withReceipt: 4, receiptPercent: 100, accounts: [], entries: [] }
  const decided: Procurement = {
    id: 'p1', title: 'Pintura', description: '', status: 'Decided', createdAt: `${today}T12:00:00Z`, requiredQuotes: 3, chosenQuoteId: 'q1',
    justification: 'Urgência.', decidedAt: `${today}T15:00:00Z`, quotes: [{ id: 'q1', supplier: 'A', amountCents: 100, notes: '', fileId: null, addedAt: `${today}T12:00:00Z` }],
  }
  const routes = {
    'GET /me': me('Counselor'), 'GET /service/contract': contract, 'GET /tickets/summary': summary, 'GET /finance/statement': statement,
    'GET /service/visits': visits([], { kept: 3, missed: 0, keptPercent: 100 }), 'GET /finance/procurements': [decided],
    'GET /building/obligations': { open: 5, overdue: 0, dueSoon: 0, items: [] },
    'GET /service/surveys': [survey({ closedAt: '2026-12-15T12:00:00Z', answers: 3, result })],
  }
  const table = () => screen.getAllByRole('row').slice(1).map((r) => Array.from(r.children).map((c) => c.textContent))

  it('puts each promise next to what happened and how it stands', async () => {
    signIn()
    fakeApi(routes)
    renderAt('/report')

    expect(await screen.findByText('3 de 5 compromissos cumpridos no mês.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Relatório do serviço' })).toBeInTheDocument()
    expect(screen.getByText(/^Residencial Jacarandá, /)).toBeInTheDocument()
    expect(table()).toEqual([
      ['Responder todo chamado em até 4 horas úteis', '9 de 10 chamados respondidos no prazo.', 'Não cumprido'],
      ['Visitar o prédio toda semana', '3 de 3 semanas com visita.', 'Cumprido'],
      ['Mostrar o comprovante de toda despesa', '4 de 4 despesas com comprovante.', 'Cumprido'],
      ['Levantar 3 orçamentos em cada contratação', '0 de 1 contratação decidida com orçamentos suficientes.', 'Não cumprido'],
      ['Manter as obrigações do prédio em dia', 'Nada vencido entre 5 obrigações.', 'Cumprido'],
    ])
    expect(screen.getByText('Média 4,0 de 5 em "Pesquisa de dezembro", com 3 respostas.')).toBeInTheDocument()
    expect(screen.getByText(/^Emitido em /)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar aos compromissos' })).toHaveAttribute('href', '/commitments')
  })

  it('prints when asked and reads the month again when the reader goes back one', async () => {
    signIn()
    const calls = fakeApi(routes)
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    const user = userEvent.setup()
    renderAt('/report')

    await user.click(await screen.findByRole('button', { name: 'Imprimir' }))
    expect(print).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    const previous = shiftMonth(month, -1)
    await waitFor(() => expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([
      `/tickets/summary?month=${previous}`, `/finance/statement?month=${previous}`, `/service/visits?month=${previous}`,
    ])))
    print.mockRestore()
  })

  it('opens the month named in the address, so a reload or a link sent to someone shows the same report', async () => {
    signIn()
    const previous = shiftMonth(month, -1)
    const calls = fakeApi(routes)
    renderAt(`/report?month=${previous}`)

    await waitFor(() => expect(calls.map((c) => c.path)).toContain(`/tickets/summary?month=${previous}`))
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled()
    expect(calls.some((c) => c.path === `/tickets/summary?month=${month}`)).toBe(false)
  })

  it('says there was nothing to measure in an empty month', async () => {
    signIn()
    fakeApi({
      ...routes, 'GET /tickets/summary': { ...summary, onTime: 0, overdue: 0, onTimePercent: null },
      'GET /finance/statement': { ...statement, expenses: 0, withReceipt: 0, receiptPercent: null },
      'GET /service/visits': visits([], { kept: 0, missed: 0, keptPercent: null }), 'GET /finance/procurements': [],
      'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [],
    })
    renderAt('/report')

    expect(await screen.findByText('Ainda não houve o que medir neste mês.')).toBeInTheDocument()
    expect(table().map((r) => r[2])).toEqual(Array(5).fill('Sem o que medir'))
    expect(screen.getByText('Nenhuma pesquisa encerrada ainda.')).toBeInTheDocument()
  })
})

describe('survey on the home screen', () => {
  it('invites a resident who has not answered the open survey', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /service/surveys': [survey()] })
    renderAt('/')

    expect(await screen.findByText('"Pesquisa de dezembro" espera a sua resposta. Leva um minuto.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Responder a pesquisa' })).toHaveAttribute('href', '/survey')
  })

  it('does not invite who already answered, nor the team that is being evaluated', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /my/units': [], 'GET /service/surveys': [survey({ myScore: 4 })] })
    const first = renderAt('/')
    await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    first.unmount()

    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /my/units': [], 'GET /service/surveys': [survey()] })
    renderAt('/')
    await screen.findByText('Você não está vinculado a uma unidade deste condomínio.')
    expect(screen.queryByText('Pesquisa de satisfação aberta')).not.toBeInTheDocument()
    expect(calls.some((c) => c.path === '/service/surveys')).toBe(false)
  })
})
