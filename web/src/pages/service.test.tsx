import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Obligations, Statement, Survey, TicketSummary, Visit, Visits } from '../api/types'
import { currentMonth, shiftMonth, todayISO } from '../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../test/server'

const today = todayISO()
const month = currentMonth()

function visit(overrides: Partial<Visit> = {}): Visit {
  return { id: 'v1', date: '2026-12-08', notes: 'Portão da garagem com ruído.', recordedAt: '2026-12-08T18:00:00Z', voidReason: null, photos: [], ...overrides }
}

function visits(items: Visit[], overrides: Partial<Visits> = {}): Visits {
  return {
    month, kept: 1, missed: 1, keptPercent: 50, items,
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
    await user.click(screen.getByRole('button', { name: 'Manter aberta' }))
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
      'GET /service/visits': visits([], { kept: 2, missed: 1, keptPercent: 66 }), 'GET /building/obligations': obligations,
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
      'GET /building/obligations': { open: 0, overdue: 0, dueSoon: 0, items: [] }, 'GET /service/surveys': [survey()],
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
      'GET /building/obligations': obligations, 'GET /service/surveys': [],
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
