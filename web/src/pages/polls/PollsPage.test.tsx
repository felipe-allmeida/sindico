import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Poll, Unit } from '../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

// The suite runs on 16/12/2026.
function poll(overrides: Partial<Poll> = {}): Poll {
  return {
    id: 'p1', question: 'Reformar o jardim este ano?', explanation: 'O orçamento é de R$ 20 mil.', counting: 'Unit', ownersOnly: false,
    openedAt: '2026-12-10T12:00:00Z', lastDay: '2026-12-20', endsAt: '2026-12-20T23:00:00Z', isOpen: true, closedAt: null,
    options: [{ id: 'yes', text: 'Sim' }, { id: 'no', text: 'Não' }, { id: 'later', text: 'Ano que vem' }],
    voted: 0, voters: 12, result: null, mine: [{ voterId: 'unit-101', voted: false, optionId: null }], ...overrides,
  }
}

const closed = (overrides: Partial<Poll> = {}) =>
  poll({ id: 'p0', question: 'Trocar a portaria?', explanation: '', isOpen: false, closedAt: '2026-12-05T15:00:00Z', lastDay: '2026-12-08', ...overrides })

function unit(id: string, number: string): Unit {
  return { id, part: '', block: 'A', number, residents: [] }
}

const card = async (question: string) => within((await screen.findByRole('heading', { name: question })).closest('section')!)

describe('polls of a resident', () => {
  it('votes in an open poll, choosing one option, and is told the vote is secret', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'), 'GET /building/polls': [poll()],
      'PUT /building/polls/p1/vote': () => ({ body: poll({ voted: 1, mine: [{ voterId: 'unit-101', voted: true, optionId: 'no' }] }) }),
    })
    const user = userEvent.setup()
    renderAt('/polls')

    const open = await card('Reformar o jardim este ano?')
    expect(open.getByText('Aberta')).toBeInTheDocument()
    expect(open.getByText('O orçamento é de R$ 20 mil.')).toBeInTheDocument()
    expect(open.getByText('Um voto por unidade · Encerra em 20/12/2026 às 20h')).toBeInTheDocument()
    expect(open.getByRole('radiogroup', { name: 'Seu voto' })).toBeInTheDocument()
    expect(open.getAllByRole('radio').map((r) => r.closest('label')!.textContent)).toEqual(['Sim', 'Não', 'Ano que vem'])
    expect(open.getByText(/O voto é secreto: a equipe vê quem votou, nunca o que escolheu/)).toBeInTheDocument()
    expect(open.getByText('O resultado parcial aparece quando 5 pessoas tiverem votado.')).toBeInTheDocument()

    await user.click(open.getByRole('button', { name: 'Enviar voto' }))
    expect(await open.findByText('Escolha uma opção.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(open.getByRole('radio', { name: 'Não' }))
    expect(open.queryByText('Escolha uma opção.')).not.toBeInTheDocument()
    await user.click(open.getByRole('button', { name: 'Enviar voto' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')).toEqual({ method: 'PUT', path: '/building/polls/p1/vote', body: { optionId: 'no' } }))
    expect(await open.findByText('Voto registrado.')).toBeInTheDocument()

    // A resident neither opens polls nor sees who voted.
    expect(screen.queryByRole('button', { name: 'Nova enquete' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Unidades que votaram/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Encerrar enquete' })).not.toBeInTheDocument()
    expect(calls.some((c) => c.path.endsWith('/turnout'))).toBe(false)
  })

  it('finds the own vote, changes it, and reads the partial count without who chose what', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Resident'),
      'GET /building/polls': [poll({
        voted: 6, result: { partial: true, votes: 5, counts: [3, 2, 0] },
        mine: [{ voterId: 'unit-101', voted: true, optionId: 'yes' }, { voterId: 'unit-102', voted: true, optionId: null }],
      })],
      'PUT /building/polls/p1/vote': () => ({ status: 409, body: { title: 'Esta enquete está encerrada.', error_code: 'building.poll_closed' } }),
    })
    const user = userEvent.setup()
    renderAt('/polls')

    const open = await card('Reformar o jardim este ano?')
    expect(open.getByRole('radio', { name: 'Sim' })).toBeChecked()
    expect(open.getByText(/Seu voto vale para as suas 2 unidades\. Alguém da sua unidade já votou\. O seu voto fica no lugar do dela\./)).toBeInTheDocument()
    const result = within(open.getByRole('region', { name: 'Resultado parcial' }))
    expect(result.getByText('Resultado parcial, com 5 votos. Ele anda de 5 em 5 pessoas, para manter o voto secreto.')).toBeInTheDocument()
    expect(result.getAllByRole('listitem').map((i) => i.textContent)).toEqual(['Sim60% · 3 votos', 'Não40% · 2 votos', 'Ano que vem0% · 0 votos'])
    expect(result.getByRole('progressbar', { name: 'Sim: 60%' })).toHaveAttribute('aria-valuenow', '60')

    await user.click(open.getByRole('radio', { name: 'Ano que vem' }))
    await user.click(open.getByRole('button', { name: 'Mudar voto' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ optionId: 'later' }))
    expect(await open.findByRole('alert')).toHaveTextContent('Esta enquete está encerrada.')
  })

  it('sees the final result of a closed poll and the own vote, and why a small one shows none', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/polls': [
        closed({ voted: 8, result: { partial: false, votes: 8, counts: [5, 3, 0] }, mine: [{ voterId: 'unit-101', voted: true, optionId: 'no' }] }),
        closed({ id: 'p00', question: 'Pintar a fachada?', ownersOnly: true, counting: 'Person', closedAt: null, endsAt: '2026-11-30T23:00:00Z', voted: 3, mine: [] }),
      ],
    })
    renderAt('/polls')

    const final = await card('Trocar a portaria?')
    expect(final.getByText('Encerrada')).toBeInTheDocument()
    expect(final.getByText('Um voto por unidade · Encerrada em 05/12/2026')).toBeInTheDocument()
    expect(final.getByText('Seu voto: Não.')).toBeInTheDocument()
    expect(final.getByText('Resultado final, com 8 votos.')).toBeInTheDocument()
    expect(final.getAllByRole('listitem').map((i) => i.textContent)).toEqual(['Sim62% · 5 votos', 'Não37% · 3 votos', 'Ano que vem0% · 0 votos'])
    expect(final.queryByRole('radio')).not.toBeInTheDocument()

    const small = await card('Pintar a fachada?')
    expect(small.getByText('Um voto por pessoa · Só proprietários · Encerrada em 30/11/2026')).toBeInTheDocument()
    expect(small.getByText('Menos de 5 pessoas votaram, então o resultado não é mostrado: ele revelaria o voto delas.')).toBeInTheDocument()
    expect(screen.getByText('Não há enquete aberta no momento.')).toBeInTheDocument()
  })

  it('is told who votes when they cannot vote in an open poll', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/polls': [poll({ mine: [], ownersOnly: true }), poll({ id: 'p2', question: 'Mudar o horário da piscina?', mine: [] })],
    })
    renderAt('/polls')

    expect((await card('Reformar o jardim este ano?')).getByText('Só os proprietários das unidades votam nesta enquete.')).toBeInTheDocument()
    expect((await card('Mudar o horário da piscina?')).getByText('Só quem é ligado a uma unidade vota nesta enquete.')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('says when no poll was opened yet', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/polls': [] })
    renderAt('/polls')

    expect(await screen.findByText('Nenhuma enquete foi aberta ainda.')).toBeInTheDocument()
    expect(screen.queryByText('Não há enquete aberta no momento.')).not.toBeInTheDocument()
  })
})

describe('polls of the team', () => {
  it('opens a poll with its options, how votes count and the last day', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/polls': [],
      'POST /building/polls': () => ({ status: 201, body: poll() }),
    })
    const user = userEvent.setup()
    renderAt('/polls')

    await user.click(await screen.findByRole('button', { name: 'Nova enquete' }))
    expect(screen.queryByRole('button', { name: 'Nova enquete' })).not.toBeInTheDocument()
    expect(screen.getByText(/^Quem pode votar e tem celular cadastrado é avisado pelo WhatsApp/)).toBeInTheDocument()
    expect(screen.getByLabelText('Último dia')).toHaveValue('2026-12-23')
    expect(screen.getByLabelText('Último dia')).toHaveAttribute('min', '2026-12-17')
    expect(screen.queryByRole('button', { name: /Remover opção/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Abrir enquete' }))
    expect(await screen.findByText('Escreva a pergunta.')).toBeInTheDocument()
    expect(screen.getAllByText('Escreva a opção ou remova.')).toHaveLength(2)
    expect(screen.queryByText('Duas opções estão iguais.')).not.toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Pergunta'), 'Reformar o jardim este ano?')
    await user.type(screen.getByLabelText('Explicação (opcional)'), 'O orçamento é de R$ 20 mil.')
    await user.type(screen.getByLabelText('Opção 1'), 'Sim')
    await user.type(screen.getByLabelText('Opção 2'), 'sim')
    await user.click(screen.getByRole('button', { name: 'Adicionar opção' }))
    await user.type(screen.getByLabelText('Opção 3'), 'Ano que vem')
    await user.click(screen.getByRole('button', { name: 'Abrir enquete' }))
    expect(await screen.findByText('Duas opções estão iguais.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Opção 2'))
    await user.type(screen.getByLabelText('Opção 2'), 'Não')
    await user.click(screen.getByRole('button', { name: 'Adicionar opção' }))
    await user.click(screen.getByRole('button', { name: 'Remover opção 4' }))
    await user.click(screen.getByRole('radio', { name: /^Uma pessoa/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Só proprietários votam' }))
    await user.clear(screen.getByLabelText('Último dia'))
    await user.type(screen.getByLabelText('Último dia'), '2026-12-31')
    await user.click(screen.getByRole('button', { name: 'Abrir enquete' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      question: 'Reformar o jardim este ano?', explanation: 'O orçamento é de R$ 20 mil.', options: ['Sim', 'Não', 'Ano que vem'],
      counting: 'Person', ownersOnly: true, lastDay: '2026-12-31',
    }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Abrir enquete' })).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Nova enquete' })).toBeInTheDocument()
  })

  it('stops at ten options and keeps the form open when the API refuses', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /building/polls': [],
      'POST /building/polls': () => ({ status: 400, body: { title: 'O último dia precisa ser depois de hoje.', error_code: 'building.poll_last_day_invalid' } }),
    })
    const user = userEvent.setup()
    renderAt('/polls')

    await user.click(await screen.findByRole('button', { name: 'Nova enquete' }))
    for (let i = 0; i < 8; i++) await user.click(screen.getByRole('button', { name: 'Adicionar opção' }))
    expect(screen.getByLabelText('Opção 10')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar opção' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Pergunta'), 'Qual cor para a fachada?')
    for (let i = 1; i <= 10; i++) await user.type(screen.getByLabelText(`Opção ${i}`), `Cor ${i}`)
    await user.click(screen.getByRole('button', { name: 'Abrir enquete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('O último dia precisa ser depois de hoje.')
    expect(screen.getByRole('button', { name: 'Abrir enquete' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Pergunta')).not.toBeInTheDocument()
  })

  it('follows who voted, moves the last day and closes the poll after confirming', async () => {
    signIn()
    // The list answers what the server holds now, so the screen shows a change only when it reads the list again.
    let current = poll({ voted: 2, voters: 4, mine: [] })
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'GET /building/polls': () => ({ body: [current] }),
      'GET /building/polls/p1/turnout': { voted: ['u-102', 'u-101'], missing: ['u-201'], unitsWithoutVoter: ['u-301'] },
      'GET /units': [unit('u-101', '101'), unit('u-102', '102'), unit('u-201', '201'), unit('u-301', '301')],
      'PUT /building/polls/p1/last-day': () => ({ body: (current = { ...current, lastDay: '2026-12-27', endsAt: '2026-12-27T23:00:00Z' }) }),
      'PUT /building/polls/p1/close': () => ({ body: (current = { ...current, isOpen: false, closedAt: '2026-12-16T15:00:00Z' }) }),
    })
    const user = userEvent.setup()
    renderAt('/polls')

    const open = await card('Reformar o jardim este ano?')
    // The team does not vote for a unit it does not have, nor is told it cannot.
    expect(open.queryByRole('radio')).not.toBeInTheDocument()
    expect(open.queryByText(/votam nesta enquete/)).not.toBeInTheDocument()
    expect(open.getByText('Unidades que votaram: 2 de 4')).toBeInTheDocument()
    expect(calls.some((c) => c.path.endsWith('/turnout'))).toBe(false)

    await user.click(open.getByRole('button', { name: 'Ver quem votou' }))
    const who = within(await open.findByRole('region', { name: 'Quem votou' }))
    expect(await who.findByText('A 101, A 102')).toBeInTheDocument()
    expect(who.getByText('A 201')).toBeInTheDocument()
    expect(who.getByText('Unidades sem ninguém que possa votar: A 301.')).toBeInTheDocument()
    await user.click(open.getByRole('button', { name: 'Esconder quem votou' }))
    expect(open.queryByRole('region', { name: 'Quem votou' })).not.toBeInTheDocument()

    await user.click(open.getByRole('button', { name: 'Mudar último dia' }))
    expect(open.getByLabelText('Último dia')).toHaveValue('2026-12-20')
    await user.click(open.getByRole('button', { name: 'Cancelar' }))
    expect(open.queryByLabelText('Último dia')).not.toBeInTheDocument()
    await user.click(open.getByRole('button', { name: 'Mudar último dia' }))
    await user.clear(open.getByLabelText('Último dia'))
    await user.click(open.getByRole('button', { name: 'Salvar último dia' }))
    expect(await open.findByText('Informe a data.')).toBeInTheDocument()
    await user.type(open.getByLabelText('Último dia'), '2026-12-27')
    await user.click(open.getByRole('button', { name: 'Salvar último dia' }))
    await waitFor(() => expect(calls.find((c) => c.path.endsWith('/last-day'))?.body).toEqual({ lastDay: '2026-12-27' }))
    expect(await open.findByText('Último dia alterado.')).toBeInTheDocument()
    expect(await open.findByText(/Encerra em 27\/12\/2026 às 20h/)).toBeInTheDocument()

    await user.click(open.getByRole('button', { name: 'Encerrar enquete' }))
    expect(open.getByText('A votação para agora e o resultado final aparece para o prédio todo.')).toBeInTheDocument()
    await user.click(open.getByRole('button', { name: 'Voltar' }))
    expect(calls.some((c) => c.path.endsWith('/close'))).toBe(false)
    await user.click(open.getByRole('button', { name: 'Encerrar enquete' }))
    await user.click(open.getByRole('button', { name: 'Encerrar agora' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/building/polls/p1/close')).toBe(true))
    expect(await screen.findByText('Não há enquete aberta no momento.')).toBeInTheDocument()
    expect((await card('Reformar o jardim este ano?')).getByText('Encerrada')).toBeInTheDocument()
  })

  it('names the people of a poll by person, and says when nobody voted', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'),
      'GET /building/polls': [poll({ counting: 'Person', voters: 2, mine: [] }), closed({ voted: 1, mine: [] })],
      'GET /building/polls/p1/turnout': { voted: [], missing: ['u7', 'u8'], unitsWithoutVoter: [] },
      'GET /units': [],
      'GET /members': [{ userId: 'u7', name: 'Bruno Lima' }, { userId: 'u8', name: 'Ana Reis' }],
    })
    const user = userEvent.setup()
    renderAt('/polls')

    const open = await card('Reformar o jardim este ano?')
    expect(open.getByText('Pessoas que votaram: 0 de 2')).toBeInTheDocument()
    await user.click(open.getByRole('button', { name: 'Ver quem votou' }))
    const who = within(await open.findByRole('region', { name: 'Quem votou' }))
    expect(await who.findByText('Ana Reis, Bruno Lima')).toBeInTheDocument()
    expect(who.getByText('ninguém ainda')).toBeInTheDocument()
    expect(who.queryByText(/Unidades sem ninguém/)).not.toBeInTheDocument()

    // A closed poll cannot be moved nor closed again.
    const done = await card('Trocar a portaria?')
    expect(done.getByText('Unidades que votaram: 1 de 12')).toBeInTheDocument()
    expect(done.queryByRole('button', { name: 'Mudar último dia' })).not.toBeInTheDocument()
    expect(done.queryByRole('button', { name: 'Encerrar enquete' })).not.toBeInTheDocument()
  })
})
