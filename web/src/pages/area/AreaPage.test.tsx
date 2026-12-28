import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('the page of an area', () => {
  const hall = { id: 'a1', name: 'Coliving', hours: 'Todos os dias, das 8h às 22h', capacity: 20, needsBooking: true, rules: 'Sem som alto.', photos: [{ id: 'p1', fileName: 'sala.png' }],
    booking: { mode: 'Team', period: 'Day', shifts: [], link: '', notes: '', needsApproval: true, maxPerMonth: null } }
  const court = { id: 'a2', name: 'Quadra', hours: '', capacity: null, needsBooking: true, rules: '', photos: [],
    booking: { mode: 'Elsewhere', period: 'Day', shifts: [], link: 'https://portal.exemplo.test/reservas', notes: 'Entre com o CPF.' } }
  const booking = (id: string, areaId: string, status: string) =>
    ({ id, areaId, areaName: 'Coliving', userId: 'u2', date: '2099-01-02', shift: '', shiftHours: '', note: '', status, answer: '', createdAt: '2026-01-01T12:00:00Z', mine: false })
  const preview = () => within(screen.getByRole('group', { name: 'Exemplo da conversa' }))

  it('a resident cannot open the page that edits an area or the one that adds it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/areas': [hall] })
    const first = renderAt('/areas/a1')

    expect(await screen.findByText('Você não tem permissão para isso.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    first.unmount()

    renderAt('/areas/new')
    expect(await screen.findByText('Você não tem permissão para isso.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
  })

  it('says when the area does not exist', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/reservations': [] })
    renderAt('/areas/nope')

    expect(await screen.findByText('Não encontrado.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '‹ Voltar às áreas comuns' })).toHaveAttribute('href', '/areas')
  })

  it('the team changes the data of an area, sees what the resident receives change, and keeps the photos', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/reservations': [], 'PUT /building/areas/a1': hall,
      'POST /building/areas/a1/photos': hall, 'DELETE /building/areas/a1/photos/p1': () => ({ status: 204 }),
    })
    const user = userEvent.setup()
    renderAt('/areas/a1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Coliving' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Dados' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('link', { name: 'Ver reservas' })).toHaveAttribute('href', '/reservations?area=a1')
    expect(screen.getByText('Até 6. A primeira é a capa.')).toBeInTheDocument()
    expect(preview().getByText('Coliving, como funciona?')).toBeInTheDocument()
    expect(preview().getByText(/Cabem 20 pessoas\./)).toBeInTheDocument()
    expect(preview().getByText(/Quer reservar\? Me diga o dia\./)).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Quantas pessoas cabem (opcional)'))
    await user.type(screen.getByLabelText('Quantas pessoas cabem (opcional)'), '3x5')
    await user.type(screen.getByLabelText('Regras de uso (opcional)'), ' Traga a sua louça.')
    expect(preview().getByText(/Cabem 35 pessoas\./)).toBeInTheDocument()
    expect(preview().getByText(/Sem som alto\. Traga a sua louça\./)).toBeInTheDocument()

    await user.upload(screen.getByLabelText('Adicionar fotos de Coliving'), new File(['x'], 'mesa.jpg', { type: 'image/jpeg' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/building/areas/a1/photos')).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Remover foto sala.png' }))
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/building/areas/a1/photos/p1')).toBe(true))

    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({
      name: 'Coliving', hours: 'Todos os dias, das 8h às 22h', schedule: [], capacity: 35, needsBooking: true, rules: 'Sem som alto. Traga a sua louça.',
      booking: { mode: 'Team', period: 'Day', shifts: [], link: '', notes: '', needsApproval: true, maxPerMonth: null },
    }))
    expect(await screen.findByRole('status')).toHaveTextContent('Salvo')
  })

  it('the tabs share what was typed, and Save in any of them stores it all', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/areas': [hall], 'GET /building/reservations': [], 'PUT /building/areas/a1': hall })
    const user = userEvent.setup()
    renderAt('/areas/a1?tab=hours')

    expect(await screen.findByRole('tab', { name: 'Horário' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByLabelText('Nome')).not.toBeInTheDocument()
    // The area still has its hours as a text: the text is shown, and it is what the resident receives.
    expect(screen.getByText(/Hoje o morador recebe: “Todos os dias, das 8h às 22h”/)).toBeInTheDocument()
    expect(preview().getByText(/Horário: Todos os dias, das 8h às 22h/)).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Segunda' }))
    expect(screen.getByLabelText('Abre às, Segunda')).toHaveValue('08:00')
    expect(preview().getByText(/Funciona seg, das 8h às 22h\./)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Dados' }))
    await user.clear(screen.getByLabelText('Nome'))
    await user.click(screen.getByRole('tab', { name: 'Reserva' }))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    // The name is missing: nothing is sent, and the person is taken to the tab that asks for it.
    expect(await screen.findByText('Informe o nome da área.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Dados' })).toHaveAttribute('aria-selected', 'true')
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    expect(preview().getByText('Nova área, como funciona?')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Nome'), 'Salão')
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      name: 'Salão', hours: 'Todos os dias, das 8h às 22h', schedule: [{ day: 'Monday', opens: '08:00', closes: '22:00' }],
    }))
    expect(screen.queryByText('Informe o nome da área.')).not.toBeInTheDocument()
  })

  it('the hours are told day by day, the first ones go to every day, and a day without a time is not saved', async () => {
    signIn()
    const week = { ...hall, hours: '', schedule: [{ day: 'Monday', opens: '09:00', closes: '22:00' }, { day: 'Friday', opens: '19:00', closes: '01:00' }], status: { state: 'Open', at: '22:00' } }
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/areas': [week], 'GET /building/reservations': [], 'PUT /building/areas/a1': week })
    const user = userEvent.setup()
    renderAt('/areas/a1?tab=hours')

    const days = within(await screen.findByRole('group', { name: 'Dias e horários' }))
    expect(screen.getByText('Aberta até 22h')).toBeInTheDocument()
    expect(days.getAllByRole('switch').map((s) => (s as HTMLInputElement).checked)).toEqual([true, false, false, false, true, false, false])
    expect(days.getAllByText('Fechada')).toHaveLength(5)
    expect(days.getByLabelText('Fecha às, Sexta')).toHaveValue('01:00')
    expect(preview().getByText(/Funciona seg, das 9h às 22h; sex, das 19h às 1h\./)).toBeInTheDocument()

    // A day turned on starts with the hours of the first day, and turned off it is closed again.
    await user.click(days.getByRole('switch', { name: 'Sábado' }))
    expect(days.getByLabelText('Abre às, Sábado')).toHaveValue('09:00')
    await user.click(days.getByRole('switch', { name: 'Sexta' }))
    expect(days.queryByLabelText('Abre às, Sexta')).not.toBeInTheDocument()

    await user.clear(days.getByLabelText('Fecha às, Sábado'))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Preencha a hora em que cada dia abre e fecha.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Usar o primeiro horário em todos os dias' }))
    expect(days.getAllByRole('switch').every((s) => (s as HTMLInputElement).checked)).toBe(true)
    expect(preview().getByText(/Funciona todos os dias, das 9h às 22h\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect((calls.find((c) => c.method === 'PUT')?.body as { schedule: unknown[] }).schedule).toHaveLength(7))
    expect((calls.find((c) => c.method === 'PUT')?.body as { schedule: unknown[] }).schedule[6]).toEqual({ day: 'Sunday', opens: '09:00', closes: '22:00' })
    expect(screen.queryByText('Preencha a hora em que cada dia abre e fecha.')).not.toBeInTheDocument()
  })

  it('the booking tab shows only the fields of the way chosen', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [court], 'GET /building/reservations': [], 'PUT /building/areas/a2': court })
    const user = userEvent.setup()
    renderAt('/areas/a2?tab=booking')

    expect(await screen.findByLabelText('Endereço da reserva')).toHaveValue('https://portal.exemplo.test/reservas')
    expect(screen.queryByRole('link', { name: 'Ver reservas' })).not.toBeInTheDocument()
    expect(preview().getByText(/A reserva é em outro site: https:\/\/portal\.exemplo\.test\/reservas/)).toBeInTheDocument()
    expect(screen.queryByText('Regras da reserva')).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Não precisa: é só chegar e usar' }))
    expect(screen.queryByLabelText('O que mais o morador precisa saber (opcional)')).not.toBeInTheDocument()
    expect(preview().getByText(/Não precisa reservar\./)).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Reserva por aqui: pelo painel ou pelo WhatsApp' }))
    expect(screen.queryByLabelText('Endereço da reserva')).not.toBeInTheDocument()
    expect(screen.getByText('Regras da reserva')).toBeInTheDocument()
    expect(screen.queryByLabelText('Nome do turno 1')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Um turno' }))
    await user.type(screen.getByLabelText('Nome do turno 1'), 'Noite')
    await user.type(screen.getByLabelText('Início do turno 1'), '19:00')
    await user.type(screen.getByLabelText('Fim do turno 1'), '23:00')
    await user.click(screen.getByRole('button', { name: 'Adicionar turno' }))
    expect(screen.getByLabelText('Nome do turno 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover turno 2' }))
    expect(screen.getByRole('button', { name: 'Remover turno 1' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'A administração confirma cada reserva' }))
    await user.type(screen.getByLabelText('Reservas por pessoa no mês'), '2x')
    expect(preview().getByText(/Cada reserva vale um turno: Noite \(19:00 às 23:00\)\. Se estiver livre, já fica confirmada\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      needsBooking: true, booking: { mode: 'Team', period: 'Shift', shifts: [{ name: 'Noite', start: '19:00', end: '23:00' }], link: '', notes: 'Entre com o CPF.', needsApproval: false, maxPerMonth: 2 },
    }))
  })

  it('says what went wrong when the area is not saved', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/areas': [hall], 'GET /building/reservations': [], 'PUT /building/areas/a1': () => ({ status: 400, body: { title: 'O nome leva no máximo 80 caracteres.', error_code: 'building.test' } }) })
    renderAt('/areas/a1')

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('O nome leva no máximo 80 caracteres.')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('removing an area tells how many bookings are cancelled before the yes', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall], 'PUT /building/areas/a1/remove': () => ({ status: 204 }),
      'GET /building/reservations': [booking('r1', 'a1', 'Pending'), booking('r2', 'a1', 'Confirmed'), booking('r3', 'a1', 'Cancelled'), booking('r4', 'a2', 'Confirmed')],
    })
    const user = userEvent.setup()
    renderAt('/areas/a1')

    await user.click(await screen.findByRole('button', { name: 'Remover Coliving' }))
    expect(await screen.findByText('As 2 reservas marcadas são canceladas, e as pessoas são avisadas. A área sai da lista, e não dá para desfazer.')).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/building/areas/a1/remove')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Remover área' }))

    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/building/areas/a1/remove')).toBe(true))
    expect(await screen.findByRole('heading', { level: 1, name: 'Áreas comuns' })).toBeInTheDocument()
  })

  it('removing an area with one booking or none says so, and a failure is told', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [hall, court], 'GET /building/reservations': [booking('r1', 'a1', 'Pending')],
      'PUT /building/areas/a2/remove': () => ({ status: 409, body: { title: 'Não deu para remover.', error_code: 'building.test' } }),
    })
    const user = userEvent.setup()
    const first = renderAt('/areas/a1')

    await user.click(await screen.findByRole('button', { name: 'Remover Coliving' }))
    expect(await screen.findByText('1 reserva marcada é cancelada, e a pessoa é avisada. A área sai da lista, e não dá para desfazer.')).toBeInTheDocument()
    first.unmount()

    renderAt('/areas/a2')
    await user.click(await screen.findByRole('button', { name: 'Remover Quadra' }))
    expect(screen.getByText('A área sai da lista, e não dá para desfazer.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remover área' }))
    expect(await screen.findByText('Não deu para remover.')).toBeInTheDocument()
  })

  it('the team adds an area with only its name and its photos, and lands on the hours', async () => {
    signIn()
    const created = { ...hall, id: 'a9', name: 'Sala de reunião', photos: [] }
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [created], 'GET /building/reservations': [],
      'POST /building/areas': () => ({ status: 201, body: created }), 'POST /building/areas/a9/photos': created,
    })
    const user = userEvent.setup()
    renderAt('/areas/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Adicionar área' })).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByText('Informe o nome da área.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Nome'), 'Sala de reunião')
    expect(preview().getByText('Sala de reunião, como funciona?')).toBeInTheDocument()
    await user.upload(screen.getByLabelText('Adicionar fotos'), [new File(['x'], 'mesa.jpg', { type: 'image/jpeg' }), new File(['y'], 'porta.jpg', { type: 'image/jpeg' })])
    await user.click(screen.getByRole('button', { name: 'Remover foto porta.jpg' }))
    expect(within(screen.getByRole('list', { name: 'Fotos escolhidas' })).getAllByRole('listitem')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.path === '/building/areas')?.body).toEqual({
      name: 'Sala de reunião', hours: '', schedule: [], capacity: null, needsBooking: false, rules: '', booking: { mode: 'None', period: 'Day', shifts: [], link: '', notes: '', needsApproval: true, maxPerMonth: null },
    }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/building/areas/a9/photos')).toBe(true))
    expect(await screen.findByRole('tab', { name: 'Horário' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { level: 1, name: 'Sala de reunião' })).toBeInTheDocument()
  })

  it('an area saved without its photos says so on its page, and a failed creation stays on the form', async () => {
    signIn()
    const created = { ...hall, id: 'a9', name: 'Sala', photos: [] }
    let fails = true
    fakeApi({
      'GET /me': me('Staff'), 'GET /building/areas': [created], 'GET /building/reservations': [],
      'POST /building/areas': () => (fails ? { status: 400, body: { title: 'Um prédio leva no máximo 60 áreas comuns.', error_code: 'building.test' } } : { status: 201, body: created }),
      'POST /building/areas/a9/photos': () => ({ status: 400, body: { title: 'Foto inválida.', error_code: 'building.test' } }),
    })
    const user = userEvent.setup()
    renderAt('/areas/new')

    await user.type(await screen.findByLabelText('Nome'), 'Sala')
    await user.upload(screen.getByLabelText('Adicionar fotos'), new File(['x'], 'mesa.jpg', { type: 'image/jpeg' }))
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByText('Um prédio leva no máximo 60 áreas comuns.')).toBeInTheDocument()

    fails = false
    await user.click(screen.getByRole('button', { name: 'Adicionar' }))
    expect(await screen.findByText('A área foi salva, mas as fotos não foram enviadas. Adicione de novo.')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Dados' })).toHaveAttribute('aria-selected', 'true')
    await user.click(screen.getByRole('tab', { name: 'Horário' }))
    expect(screen.queryByText('A área foi salva, mas as fotos não foram enviadas. Adicione de novo.')).not.toBeInTheDocument()
  })
  it('the team closes an area for a while after seeing the bookings of those days, and a list that changed is read again', async () => {
    signIn()
    let area: object = hall
    let refusals = 1
    const closure = { firstDay: '2099-01-02', lastDay: '2099-01-05', reason: 'Pintura' }
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/areas': () => ({ body: [area] }), 'GET /building/reservations': [],
      'GET /building/areas/a1/closure/bookings': [booking('r1', 'a1', 'Confirmed'), { ...booking('r2', 'a1', 'Pending'), date: '2099-01-03', shift: 'Noite' }],
      'PUT /building/areas/a1/closure': () => {
        if (refusals-- > 0) return { status: 409, body: { title: 'As reservas desses dias mudaram. Veja a lista de novo antes de fechar.', error_code: 'building.closure_bookings_changed' } }
        area = { ...hall, closure }
        return { body: area }
      },
    })
    const user = userEvent.setup()
    renderAt('/areas/a1')

    await user.click(await screen.findByRole('button', { name: 'Fechar por um tempo' }))
    expect(screen.getByRole('tab', { name: 'Horário' })).toHaveAttribute('aria-selected', 'true')
    // On the tab of the hours the card is the way in, so the button of the header leaves.
    expect(screen.queryByRole('button', { name: 'Fechar por um tempo' })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Motivo (opcional)'), 'Pintura')
    fireEvent.change(screen.getByLabelText('Primeiro dia'), { target: { value: '2099-01-02' } })
    fireEvent.change(screen.getByLabelText('Último dia'), { target: { value: '2099-01-05' } })
    expect(await screen.findByText('2 reservas nesses dias são canceladas, e as pessoas são avisadas: 02/01, 03/01 (Noite).')).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/building/areas/a1/closure/bookings?firstDay=2099-01-02&lastDay=2099-01-05')).toBe(true)

    // With bookings on those days, closing asks once more before anything is sent.
    await user.click(screen.getByRole('button', { name: 'Fechar a área' }))
    expect(within(screen.getByRole('group', { name: 'Confirmar' })).getByText('Fechar e cancelar 2 reservas? Não dá para desfazer.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Fechar e avisar' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ ...closure, bookings: ['r1', 'r2'] }))

    // The bookings changed in between: nothing was closed, the reason is said and the list is read again.
    expect(await screen.findByText('As reservas desses dias mudaram. Veja a lista de novo antes de fechar.')).toBeInTheDocument()
    await waitFor(() => expect(calls.filter((c) => c.path.startsWith('/building/areas/a1/closure/bookings')).length).toBeGreaterThan(1))
    await user.click(await screen.findByRole('button', { name: 'Fechar a área' }))
    await user.click(screen.getByRole('button', { name: 'Fechar e avisar' }))

    expect(await screen.findByText('02/01 a 05/01')).toBeInTheDocument()
    expect(screen.getByText('Pintura')).toBeInTheDocument()
    // The closure did not start yet, so it is called off and not reopened.
    expect(screen.getByRole('button', { name: 'Desmarcar' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Primeiro dia')).not.toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'PUT' && c.path === '/building/areas/a1/closure')).toHaveLength(2)
    expect(calls.some((c) => c.method === 'PUT' && c.path === '/building/areas/a1')).toBe(false)
  })

  it('an area closed now says until when, tells the resident so, is changed and reopens today', async () => {
    signIn()
    const shut = {
      ...hall, schedule: [{ day: 'Monday', opens: '09:00', closes: '22:00' }], status: { state: 'ClosedUntil', at: null, until: '2099-01-05' },
      closure: { firstDay: '2020-01-01', lastDay: '2099-01-05', reason: '' },
    }
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/areas': [shut], 'GET /building/reservations': [], 'GET /building/areas/a1/closure/bookings': [],
      'PUT /building/areas/a1/reopen': { ...shut, closure: null }, 'PUT /building/areas/a1/closure': shut,
    })
    const user = userEvent.setup()
    renderAt('/areas/a1?tab=hours')

    expect(await screen.findByText('Fechada até 05/01')).toBeInTheDocument()
    expect(preview().getByText(/Está fechada até 05\/01\./)).toBeInTheDocument()
    expect(preview().getByText(/Depois disso, funciona seg, das 9h às 22h\./)).toBeInTheDocument()
    expect(preview().queryByText(/Quer reservar\?/)).not.toBeInTheDocument()
    expect(screen.getByText('01/01 a 05/01')).toBeInTheDocument()
    expect(screen.getByText('Sem motivo informado')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Alterar' }))
    expect(screen.getByRole('heading', { name: 'Alterar o fechamento' })).toBeInTheDocument()
    expect(screen.getByLabelText('Último dia')).toHaveValue('2099-01-05')
    expect(await screen.findByText('Nenhuma reserva nesses dias.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Último dia'), { target: { value: '2019-12-31' } })
    expect(screen.getByText('O último dia é o primeiro dia ou um depois dele, e não pode ser antes de hoje.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salvar o fechamento' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Último dia'), { target: { value: '2099-02-01' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar o fechamento' })).toBeEnabled())
    // No booking on those days: it is saved without asking again.
    await user.click(screen.getByRole('button', { name: 'Salvar o fechamento' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/areas/a1/closure' && c.method === 'PUT')?.body)
      .toEqual({ reason: '', firstDay: '2020-01-01', lastDay: '2099-02-01', bookings: [] }))

    await user.click(await screen.findByRole('button', { name: 'Reabrir hoje' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/building/areas/a1/reopen')).toBe(true))
  })
})
