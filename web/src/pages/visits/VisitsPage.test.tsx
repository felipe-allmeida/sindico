import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Visit, Visits } from '../../api/types'
import { currentMonth, shiftMonth, todayISO } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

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

  it('a link with a month opens the visits of that month, and a future or malformed month opens the current one', async () => {
    signIn()
    const previous = shiftMonth(month, -2)
    const calls = fakeApi({ 'GET /me': me('Resident'), 'GET /service/visits': visits([]) })
    const { unmount } = renderAt(`/visits?month=${previous}`)

    expect(await screen.findByText('Nenhuma visita registrada nestas semanas.')).toBeInTheDocument()
    expect(calls.map((c) => c.path)).toContain(`/service/visits?month=${previous}`)
    expect(screen.getByRole('button', { name: 'Mês seguinte' })).toBeEnabled()
    unmount()

    calls.length = 0
    renderAt(`/visits?month=${shiftMonth(month, 1)}`)
    expect(await screen.findByText('Nenhuma visita registrada nestas semanas.')).toBeInTheDocument()
    expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining([`/service/visits?month=${month}`]))
    expect(calls.map((c) => c.path)).not.toContain(`/service/visits?month=${shiftMonth(month, 1)}`)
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
