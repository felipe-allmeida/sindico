import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { Notice } from '../../api/types'
import { noticeDraft } from '../../components/features/notices/noticeDraft'
import { todayISO } from '../../lib/dates'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
const notice = (id: string, title: string, body = 'Quinta, das 9h às 12h.', publishedAt = new Date().toISOString()): Notice => ({ id, title, body, publishedAt })
// The server of these tests cannot send e-mail, as one without a provider.
const reach = { byPhone: 41, noPhone: 3, byEmail: 0, emailOn: false }
const reachWithEmail = { byPhone: 41, noPhone: 3, byEmail: 12, emailOn: true }

afterEach(() => noticeDraft.clear())

describe('notices, as a resident reads them', () => {
  it('a resident reads the notices and cannot write', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização', 'Sábado de manhã.')] })
    renderAt('/notices')

    expect(await screen.findByRole('heading', { name: 'Falta de água' })).toBeInTheDocument()
    expect(screen.getByText('Quinta, das 9h às 12h.')).toBeInTheDocument()
    expect(screen.getByText('Sábado de manhã.')).toBeInTheDocument()
    // Under "Hoje", the time is enough to say when it went out.
    expect(screen.getAllByText(/^\d\d:\d\d$/)).toHaveLength(2)
    expect(screen.queryByRole('link', { name: 'Escrever aviso' })).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('groups the notices by when they were published, the newest first', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/notices': [notice('n3', 'Pintura da fachada', 'Obra.', daysAgo(120)), notice('n1', 'Falta de água'), notice('n2', 'Portão em teste', 'Regulado.', daysAgo(1))],
    })
    renderAt('/notices')

    const today = await screen.findByRole('region', { name: 'Hoje' })
    expect(within(today).getByRole('heading', { name: 'Falta de água' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Ontem' })).getByRole('heading', { name: 'Portão em teste' })).toBeInTheDocument()
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titles).toEqual(['Falta de água', 'Portão em teste', 'Pintura da fachada'])
  })

  it('a resident sees neither who received a notice nor who sent it', async () => {
    signIn()
    const sent: Notice = { ...notice('n1', 'Obra na garagem'), attachments: [{ id: 'a1', fileName: 'planta.pdf', contentType: 'application/pdf', size: 10 }], delivery: { sent: 12, waiting: 3, failed: 2, noPhone: 1, emailed: 6, emailFailed: 0, missed: 0 }, publishedBy: 'Paula Teixeira' }
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/notices': [sent] })
    renderAt('/notices')

    expect(await screen.findByRole('button', { name: 'planta.pdf' })).toBeInTheDocument()
    expect(screen.queryByText(/WhatsApp/)).not.toBeInTheDocument()
    expect(screen.queryByText('Paula Teixeira')).not.toBeInTheDocument()
    expect(screen.queryByText('Quem recebeu')).not.toBeInTheDocument()
  })
})

describe('notices, as the team sees them', () => {
  const old = notice('n1', 'Assembleia em janeiro', 'A assembleia será no dia 20,\nno salão de festas.', daysAgo(20))
  const recent: Notice = {
    ...notice('n2', 'Falta de água'), publishedBy: 'Paula Teixeira', delivery: { sent: 12, waiting: 29, failed: 1, noPhone: 3, emailed: 0, emailFailed: 0, missed: 4 },
    attachments: [{ id: 'a1', fileName: 'planta.pdf', contentType: 'application/pdf', size: 10 }],
  }

  it('lists the notices, newest first, with the start of the text and when, and opens the newest beside the list', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [old, recent] })
    renderAt('/notices')

    const list = await screen.findByRole('list', { name: 'Avisos' })
    const rows = within(list).getAllByRole('link')
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/notices?notice=n2', '/notices?notice=n1'])
    expect(rows[0]).toHaveAttribute('aria-current', 'true')
    expect(rows[1]).toHaveAccessibleName(/^Assembleia em janeiro ?A assembleia será no dia 20, no salão de festas\. ?\d\d\/\d\d$/)
    expect(screen.getByRole('status')).toHaveTextContent('2 avisos')
    expect(screen.getByRole('heading', { level: 2, name: 'Falta de água' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Escrever aviso' })).toHaveAttribute('href', '/notices?write')
  })

  it('opens the notice chosen in the list', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [old, recent] })
    const user = userEvent.setup()
    renderAt('/notices')

    await user.click(await screen.findByRole('link', { name: /Assembleia em janeiro/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Assembleia em janeiro' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Falta de água' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Assembleia em janeiro/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('link', { name: 'Voltar aos avisos' })).toHaveAttribute('href', '/notices')
    // The sending of this one has not been counted yet.
    expect(screen.getByText('O envio ainda não terminou.')).toBeInTheDocument()
  })

  it('searches the title and the text, without minding accents or capitals', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [old, recent] })
    const user = userEvent.setup()
    renderAt('/notices')

    const search = await screen.findByRole('searchbox', { name: 'Buscar no título ou no texto' })
    await user.type(search, 'AGUA')
    expect(within(screen.getByRole('list', { name: 'Avisos' })).getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('1 aviso')
    await user.clear(search)
    await user.type(search, 'salão')
    expect(within(screen.getByRole('list', { name: 'Avisos' })).getByRole('link')).toHaveAccessibleName(/Assembleia/)
    await user.clear(search)
    await user.type(search, 'piscina')
    expect(screen.queryByRole('list', { name: 'Avisos' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Nenhum aviso encontrado.')
  })

  it('says in a few words who received the notice and who sent it, and never who read it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [recent] })
    renderAt('/notices')

    const delivery = await screen.findByRole('complementary', { name: 'Entrega' })
    expect(within(delivery).getByText('41 de 45 pessoas')).toBeInTheDocument()
    const lines = within(delivery).getAllByRole('listitem').map((line) => line.textContent)
    expect(lines).toEqual(['41pelo WhatsApp29 recebem quando escreverem', '4não receberam1 com falha no WhatsApp, 3 sem telefoneCadastrar telefones'])
    expect(within(delivery).getByRole('link', { name: 'Cadastrar telefones' })).toHaveAttribute('href', '/units?filter=MissingPhone')
    expect(within(delivery).getByText('Paula Teixeira')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'planta.pdf' })).toBeInTheDocument()
    expect(screen.queryByText(/leram|lido/)).not.toBeInTheDocument()
  })

  it('says how many got the notice by e-mail and why, and that the e-mail was sent, never that it was read', async () => {
    signIn()
    const mailed: Notice = { ...recent, delivery: { sent: 12, waiting: 29, failed: 1, noPhone: 3, emailed: 32, emailFailed: 1, missed: 1 } }
    fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [mailed] })
    renderAt('/notices')

    const delivery = await screen.findByRole('complementary', { name: 'Entrega' })
    expect(within(delivery).getByText('44 de 45 pessoas')).toBeInTheDocument()
    expect(within(delivery).getAllByRole('listitem').map((line) => line.textContent)).toEqual([
      '41pelo WhatsApp29 recebem quando escreverem',
      '32por e-mail1 com falha no WhatsApp, 3 sem telefone, 1 e-mail com falhaCadastrar telefones',
      '1não receberam',
    ])
    expect(within(delivery).getAllByRole('link', { name: 'Cadastrar telefones' })).toHaveLength(1)
    expect(screen.queryByText(/leram|lido|entregue/)).not.toBeInTheDocument()
  })

  it('counts, before sending, who gets the whole notice by e-mail', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [old], 'GET /building/notices/reach': reachWithEmail })
    renderAt('/notices?write')

    const receives = await screen.findByRole('region', { name: 'Quem recebe' })
    expect(within(receives).getByText('44 de 44 pessoas')).toBeInTheDocument()
    expect(within(receives).getAllByRole('listitem').map((line) => line.textContent)).toEqual([
      '41pelo WhatsApp', '12por e-mail3 sem telefone, 9 recebem só o título no WhatsAppCadastrar telefones',
    ])
    expect(screen.getByText(/O aviso completo vai também por e-mail para essas pessoas\./)).toBeInTheDocument()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
  })

  it('shows the message as it arrives on WhatsApp while it is written, and how many people receive it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [old], 'GET /building/notices/reach': reach })
    const user = userEvent.setup()
    renderAt('/notices?write')

    const preview = await screen.findByRole('region', { name: 'Como chega no WhatsApp' })
    expect(preview).toHaveTextContent('📢 Aviso do Residencial JacarandáAssunto: Título do avisoMensagem:O texto do aviso aparece aqui.Para falar com o prédio, responda esta mensagem.')
    await user.type(screen.getByLabelText('Título'), 'Falta de água')
    await user.type(screen.getByLabelText('Aviso'), 'Quinta, das 9h às 12h.')
    expect(preview).toHaveTextContent('Assunto: Falta de águaMensagem:Quinta, das 9h às 12h.Para falar')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), [new File(['x'], 'planta.pdf', { type: 'application/pdf' }), new File(['y'], 'foto.png', { type: 'image/png' })])
    expect(preview).toHaveTextContent('planta.pdf📢')
    expect(preview).toHaveTextContent('Os outros arquivos estão no painel: http://localhost:3000/notices')
    expect(preview).not.toHaveTextContent('foto.png')

    const receives = await screen.findByRole('region', { name: 'Quem recebe' })
    expect(within(receives).getByText('41 de 44 pessoas')).toBeInTheDocument()
    expect(within(receives).getAllByRole('listitem').map((line) => line.textContent)).toEqual(['41pelo WhatsApp', '3não recebem3 sem telefoneCadastrar telefones'])
    // Without e-mail on the server, the screen says the notice does not go by e-mail.
    expect(screen.getByRole('note')).toHaveTextContent('O e-mail não está configurado, então o aviso não sai por e-mail')
    expect(screen.queryByText(/vai também por e-mail/)).not.toBeInTheDocument()
    // The list stays where it is, with no row marked as open.
    expect(screen.getByRole('link', { name: /Assembleia em janeiro/ })).not.toHaveAttribute('aria-current')
  })

  it('cuts a long text in the preview and says the rest is on the panel', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [], 'GET /building/notices/reach': reach })
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.click(await screen.findByLabelText('Aviso'))
    await user.paste('a'.repeat(701))

    const preview = screen.getByRole('region', { name: 'Como chega no WhatsApp' })
    expect(preview).toHaveTextContent(`Mensagem:${'a'.repeat(700)}…O texto completo está no painel: http://localhost:3000/notices`)
  })

  it('sends nothing before the confirmation, which says how many people and that it cannot be edited', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/notices': [old], 'GET /building/notices/reach': reach,
      'POST /building/notices': () => ({ status: 201, body: notice('n9', 'Falta de água') }),
    })
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.click(await screen.findByRole('button', { name: 'Revisar e enviar' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Escreva o aviso.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Confirmar o envio' })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Título'), 'Falta de água')
    await user.type(screen.getByLabelText('Aviso'), 'Quinta, das 9h às 12h.')
    await screen.findByText('41 de 44 pessoas')
    await user.click(screen.getByRole('button', { name: 'Revisar e enviar' }))

    const confirm = await screen.findByRole('group', { name: 'Confirmar o envio' })
    expect(confirm).toHaveTextContent('Vai agora para 41 pessoas pelo WhatsApp, e não dá para editar depois.')
    expect(screen.getByLabelText('Título')).toHaveAttribute('readonly')
    expect(calls.some((call) => call.method === 'POST')).toBe(false)

    await user.click(within(confirm).getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('group', { name: 'Confirmar o envio' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Título')).not.toHaveAttribute('readonly')
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
  })

  it('two touches on "Enviar aviso" create one notice, which opens beside the list', async () => {
    signIn()
    const created = notice('n9', 'Falta de água')
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/notices': [old, created], 'GET /building/notices/reach': reach,
      'POST /building/notices': () => ({ status: 201, body: created }),
    })
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.type(await screen.findByLabelText('Título'), 'Falta de água')
    await user.type(screen.getByLabelText('Aviso'), 'Quinta, das 9h às 12h.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), new File(['x'], 'planta.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Revisar e enviar' }))
    await user.dblClick(await screen.findByRole('button', { name: 'Enviar aviso' }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Falta de água' })).toBeInTheDocument())
    const posts = calls.filter((call) => call.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0]!.body).toEqual({ title: 'Falta de água', body: 'Quinta, das 9h às 12h.', files: ['planta.pdf'] })
    expect(screen.queryByLabelText('Aviso')).not.toBeInTheDocument()
    expect(noticeDraft.read()).toEqual({ title: '', body: '', files: [], when: 'now', day: '', time: '' })
  })

  it('refuses more than five files before asking to confirm', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [], 'GET /building/notices/reach': reach })
    const user = userEvent.setup()
    renderAt('/notices')

    expect(await screen.findByText('Nenhum aviso no momento.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Escrever aviso' }))
    await user.type(screen.getByLabelText('Título'), 'Fotos')
    await user.type(screen.getByLabelText('Aviso'), 'Seguem.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), Array.from({ length: 6 }, (_, i) => new File(['x'], `f${i}.png`, { type: 'image/png' })))
    await user.click(screen.getByRole('button', { name: 'Revisar e enviar' }))

    expect(screen.getByText('Um aviso leva no máximo 5 arquivos.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Confirmar o envio' })).not.toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
  })

  it('keeps what was written while the page is open, after the form is left', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [old], 'GET /building/notices/reach': reach })
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.type(await screen.findByLabelText('Título'), 'Falta de água')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), new File(['x'], 'planta.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Escrever aviso' }))

    expect(screen.getByLabelText('Título')).toHaveValue('Falta de água')
    expect(screen.getByText('planta.pdf', { selector: 'p' })).toBeInTheDocument()
  })

  it('says what went wrong when the API refuses the notice, and keeps the form', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Staff'), 'GET /building/notices': [], 'GET /building/notices/reach': reach,
      'POST /building/notices': () => ({ status: 400, body: { title: 'Este tipo de arquivo não é aceito.', error_code: 'building.file_type_not_allowed' } }),
    })
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.type(await screen.findByLabelText('Título'), 'Falta de água')
    await user.type(screen.getByLabelText('Aviso'), 'Quinta.')
    await user.click(screen.getByRole('button', { name: 'Revisar e enviar' }))
    await user.click(await screen.findByRole('button', { name: 'Enviar aviso' }))

    expect(await screen.findByText('Este tipo de arquivo não é aceito.')).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toHaveValue('Falta de água')
  })
})

describe('notices that wait for their time', () => {
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()
  const sent: Notice = { ...notice('n1', 'Falta de água'), sent: true, publishedBy: 'Paula Teixeira' }
  const waiting: Notice = {
    ...notice('s1', 'Dedetização', 'Sábado de manhã.'), sent: false, scheduledFor: inDays(3), publishedBy: 'Paula Teixeira',
    attachments: [{ id: 'a1', fileName: 'planta.pdf', contentType: 'application/pdf', size: 10 }, { id: 'a2', fileName: 'foto.png', contentType: 'image/png', size: 10 }],
  }
  const routes = { 'GET /me': me('Manager'), 'GET /building/notices': [sent, waiting], 'GET /building/notices/reach': reach }

  it('lists a waiting notice first, with the day it goes out, and says who scheduled it and who would receive it', async () => {
    signIn()
    const calls = fakeApi(routes)
    renderAt('/notices')

    const rows = within(await screen.findByRole('list', { name: 'Avisos' })).getAllByRole('link')
    expect(rows.map((row) => row.getAttribute('href'))).toEqual(['/notices?notice=s1', '/notices?notice=n1'])
    expect(rows[0]).toHaveAccessibleName(/Agendado, \d\d\/\d\d$/)
    expect(calls.some((call) => call.path === '/building/notices?scheduled=true')).toBe(true)
    expect(screen.getByRole('heading', { level: 2, name: 'Dedetização' })).toBeInTheDocument()
    expect(screen.getByText((_, element) => element?.tagName === 'P' && /^Agendado para \d\d\/\d\d às \d\d:\d\d$/.test(element.textContent ?? ''))).toBeInTheDocument()
    const side = screen.getByRole('complementary', { name: 'Alcance' })
    expect(await within(side).findByText('41 de 44 pessoas')).toBeInTheDocument()
    expect(within(side).getByText('Quem recebe é contado de novo na hora do envio.')).toBeInTheDocument()
    expect(within(side).getByRole('heading', { name: 'Agendado por' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute('href', '/notices?edit=s1')
    expect(screen.getByRole('button', { name: 'Enviar agora' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar envio' })).toBeInTheDocument()
  })

  it('a notice that went out has no way to edit, send again or cancel', async () => {
    signIn()
    fakeApi(routes)
    renderAt('/notices?edit=n1')

    expect(await screen.findByRole('heading', { level: 2, name: 'Falta de água' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Título')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enviar agora' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar envio' })).not.toBeInTheDocument()
  })

  it('schedules a notice for another date after a confirmation that says when and that it can still be changed', async () => {
    signIn()
    const calls = fakeApi({ ...routes, 'POST /building/notices': () => ({ status: 201, body: waiting }) })
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.type(await screen.findByLabelText('Título'), 'Dedetização')
    await user.type(screen.getByLabelText('Aviso'), 'Sábado de manhã.')
    expect(screen.queryByLabelText('Dia')).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Em outra data' }))
    // The next morning is offered, and the person changes it.
    expect(screen.getByLabelText('Horário')).toHaveValue('09:00')
    const day = (screen.getByLabelText('Dia') as HTMLInputElement).value
    expect(day > todayISO()).toBe(true)
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '08:30' } })
    await screen.findByText('41 de 44 pessoas')
    await user.click(screen.getByRole('button', { name: 'Revisar e agendar' }))

    const confirm = await screen.findByRole('group', { name: 'Confirmar o agendamento' })
    expect(confirm).toHaveTextContent(/^Vai para 41 pessoas pelo WhatsApp em \d\d\/\d\d às 08:30\. Até lá, dá para editar ou cancelar\./)
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
    await user.click(within(confirm).getByRole('button', { name: 'Agendar aviso' }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: 'Dedetização' })).toBeInTheDocument())
    expect(calls.find((call) => call.method === 'POST')!.body).toEqual({ title: 'Dedetização', body: 'Sábado de manhã.', day, time: '08:30' })
  })

  it('refuses a time that has passed before asking to confirm', async () => {
    signIn()
    const calls = fakeApi(routes)
    const user = userEvent.setup()
    renderAt('/notices?write')

    await user.type(await screen.findByLabelText('Título'), 'Dedetização')
    await user.type(screen.getByLabelText('Aviso'), 'Sábado de manhã.')
    await user.click(screen.getByRole('radio', { name: 'Em outra data' }))
    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: todayISO(new Date(Date.now() - 86_400_000)) } })
    await user.click(screen.getByRole('button', { name: 'Revisar e agendar' }))

    expect(await screen.findByText('Escolha um dia e um horário que ainda não passaram.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Confirmar o agendamento' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Dia'), { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Revisar e agendar' }))
    expect(await screen.findByText('Escolha o dia e o horário.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
  })

  it('edits a waiting notice: the text, the files it keeps and the time', async () => {
    signIn()
    const calls = fakeApi({ ...routes, 'PUT /building/notices/s1': () => ({ body: { ...waiting, title: 'Dedetização adiada' } }) })
    const user = userEvent.setup()
    renderAt('/notices?edit=s1')

    expect(await screen.findByRole('heading', { level: 2, name: 'Editar aviso' })).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toHaveValue('Dedetização')
    expect(screen.getByLabelText('Aviso')).toHaveValue('Sábado de manhã.')
    expect(screen.getByRole('radio', { name: 'Em outra data' })).toBeChecked()
    expect(screen.getByLabelText('Dia')).toHaveValue(todayISO(new Date(waiting.scheduledFor!)))
    expect(screen.getByRole('link', { name: /Dedetização/ })).toHaveAttribute('aria-current', 'true')
    await user.click(screen.getByRole('button', { name: 'Remover planta.pdf' }))
    expect(within(screen.getByRole('list', { name: 'Arquivos que o aviso já tem' })).getAllByRole('listitem')).toHaveLength(1)
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), new File(['x'], 'nova.pdf', { type: 'application/pdf' }))
    await user.clear(screen.getByLabelText('Título'))
    await user.type(screen.getByLabelText('Título'), 'Dedetização adiada')
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '10:15' } })
    await user.click(screen.getByRole('button', { name: 'Revisar e agendar' }))
    await user.click(await screen.findByRole('button', { name: 'Agendar aviso' }))

    await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true))
    expect(calls.find((call) => call.method === 'PUT')).toEqual({
      method: 'PUT', path: '/building/notices/s1',
      body: { title: 'Dedetização adiada', body: 'Sábado de manhã.', day: todayISO(new Date(waiting.scheduledFor!)), time: '10:15', keep: 'a2', files: ['nova.pdf'] },
    })
    // What was being written as a new notice is not touched by an edit.
    expect(noticeDraft.read().title).toBe('')
    await waitFor(() => expect(screen.queryByLabelText('Título')).not.toBeInTheDocument())
  })

  it('sends a waiting notice now only after the confirmation', async () => {
    signIn()
    const calls = fakeApi({ ...routes, 'PUT /building/notices/s1/send-now': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/notices?notice=s1')

    await screen.findByText('41 de 44 pessoas')
    await user.click(screen.getByRole('button', { name: 'Enviar agora' }))
    expect(screen.getByText('Vai agora para 41 pessoas pelo WhatsApp, e não dá para editar depois.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Enviar agora' }))

    await waitFor(() => expect(calls.filter((call) => call.method === 'PUT').map((call) => call.path)).toEqual(['/building/notices/s1/send-now']))
  })

  it('cancels the sending only after the confirmation, and leaves the notice', async () => {
    signIn()
    let cancelled = false
    const calls = fakeApi({
      ...routes, 'GET /building/notices': () => ({ body: cancelled ? [sent] : [sent, waiting] }),
      'PUT /building/notices/s1/cancel': () => { cancelled = true; return { status: 204 } },
    })
    const user = userEvent.setup()
    renderAt('/notices?notice=s1')

    await user.click(await screen.findByRole('button', { name: 'Cancelar envio' }))
    expect(screen.getByText('O aviso é apagado e ninguém recebe.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(calls.some((call) => call.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Cancelar envio' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar envio' }))

    await waitFor(() => expect(calls.filter((call) => call.method === 'PUT').map((call) => call.path)).toEqual(['/building/notices/s1/cancel']))
    await waitFor(() => expect(screen.queryByRole('link', { name: /Dedetização/ })).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 2, name: 'Falta de água' })).toBeInTheDocument()
  })

  it('says what went wrong when the notice went out while it was being cancelled', async () => {
    signIn()
    fakeApi({ ...routes, 'PUT /building/notices/s1/cancel': () => ({ status: 409, body: { title: 'Este aviso já foi enviado e não pode mais ser alterado.', error_code: 'building.notice_already_sent' } }) })
    const user = userEvent.setup()
    renderAt('/notices?notice=s1')

    await user.click(await screen.findByRole('button', { name: 'Cancelar envio' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar envio' }))

    expect(await screen.findByText('Este aviso já foi enviado e não pode mais ser alterado.')).toBeInTheDocument()
  })
})
