import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Survey } from '../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

function survey(overrides: Partial<Survey> = {}): Survey {
  return { id: 's1', title: 'Pesquisa de dezembro', openedAt: '2026-12-01T12:00:00Z', closedAt: null, answers: 0, myScore: null, myComment: null, result: null, ...overrides }
}

const result = { averageTenths: 40, satisfiedPercent: 66, counts: [0, 0, 1, 1, 1] }

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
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
