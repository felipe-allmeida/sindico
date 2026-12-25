import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import type { AccessLogEntry, RecordedChange, Role } from '../../api/types'
import { MeContext, withPermissions } from '../../app/session/me'
import { choose, fakeApi, me } from '../../test/server'
import { SiteTheme } from '../../theme/SiteTheme'
import { AuditPage } from './AuditPage'

/** The audit answers a page with its total; a test gives only the records of the page. */
function fakeAudit(routes: Record<string, object>) {
  return fakeApi(Object.fromEntries(Object.entries(routes).map(([route, answer]) =>
    [route, route.includes('/audit/') && Array.isArray(answer) ? { total: answer.length, items: answer } : answer])))
}

function read(id: string, overrides: Partial<AccessLogEntry> = {}): AccessLogEntry {
  return { id, actorUserId: 'u1', actorName: 'Paula Souza', actorRole: 'Manager', resourceName: 'Marina Dias', source: 'api', resource: 'member', resourceId: 'u2', fields: 'email,phone', times: 1, at: '2026-12-08T15:30:00Z', ...overrides }
}

function change(id: string, overrides: Partial<RecordedChange> = {}): RecordedChange {
  return {
    id, actionId: `action-${id}`, actorUserId: 'u1', actorName: 'Paula Souza', actorRole: 'Manager', source: 'api', entity: 'Notice',
    entityId: `notice-${id}`, action: 'Added', count: 1, removed: false, subject: 'Portão em conserto', personName: null,
    fields: [], at: '2026-12-08T15:30:00Z', ...overrides,
  }
}

/** Where the page is now, so a test can see the page number written in the address. */
function Address() {
  const location = useLocation()
  return <output aria-label="address">{location.pathname + location.search}</output>
}

/** The audit screen alone, as the panel shows it; the route and the menu entry are added by the panel. */
function renderAudit(role: Role, path = '/audit') {
  const unstyled = createCache({ key: 'test', container: document.createElement('div') })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <CacheProvider value={unstyled}>
      <SiteTheme>
        <QueryClientProvider client={client}>
          <MeContext.Provider value={withPermissions(me(role))}>
            <MemoryRouter initialEntries={[path]}>
              <Routes><Route path="/audit" element={<><AuditPage /><Address /></>} /></Routes>
            </MemoryRouter>
          </MeContext.Provider>
        </QueryClientProvider>
      </SiteTheme>
    </CacheProvider>,
  )
}

/** The tests run on the 16th of December of 2026, a Wednesday, so the audit opens from the 17th of November. */
const opening = 'from=2026-11-17&to=2026-12-16'

const narrow = window.matchMedia
/** Every media query answers yes: the lines are a table, as on a wide screen, and the filters go behind their button, as on a phone. */
const everyQuery = () => { window.matchMedia = (query: string) => ({ ...narrow(query), matches: true }) }
afterEach(() => { window.matchMedia = narrow })

const asked = (calls: { path: string }[], list: string) => calls.filter((call) => call.path.startsWith(`/audit/${list}`)).map((call) => call.path.replace(`/audit/${list}?`, ''))

describe('audit of the changes', () => {
  it('opens first, in the last thirty days, by day, with what was done in words and each value before and now', async () => {
    const calls = fakeAudit({
      'GET /audit/changes': [
        change('c1', { entity: 'LedgerEntry', action: 'Modified', subject: 'Material elétrico', entityId: 'e1', at: '2026-12-16T14:20:00Z',
          fields: [{ field: 'AmountCents', before: 30000, after: 31000 }, { field: 'Supplier', before: null, after: 'Casa do Eletricista' }] }),
        change('c2', { actorUserId: 'u2', actorName: 'Bruno Reis', actorRole: 'Resident', source: 'conversation', entity: 'Ticket', entityId: 't1', subject: 'Lâmpada queimada', at: '2026-12-15T18:00:00Z' }),
        change('c3', { actorUserId: null, actorName: null, actorRole: 'System', source: 'system', entity: 'Poll', action: 'Modified', subject: 'Trocar o piso?', at: '2026-12-14T09:00:00Z',
          fields: [{ field: 'ClosedAt', before: null, after: '2026-12-14T09:00:00Z' }] }),
      ],
    })
    renderAudit('Manager')

    expect(screen.getByRole('heading', { level: 1, name: 'Auditoria' })).toBeInTheDocument()
    expect(screen.getByText('Só o síndico vê. Nenhum registro pode ser alterado ou apagado aqui.')).toBeInTheDocument()
    const today = await screen.findByRole('list', { name: 'Alterações no prédio, Hoje, quarta-feira, 16 de dezembro' })
    expect(asked(calls, 'changes')).toEqual([`page=1&${opening}`])
    expect(calls.some((call) => call.path.startsWith('/audit/access-log'))).toBe(false)
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('3 registros')
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).not.toBeInTheDocument()

    const entry = within(today).getByRole('listitem')
    expect(entry).toHaveTextContent('Corrigiu o lançamento Material elétrico')
    expect(entry).toHaveTextContent('Valor R$ 300,00 →mudou para R$ 310,00')
    expect(entry).toHaveTextContent('Fornecedor Casa do Eletricista')
    expect(entry).toHaveTextContent('Paula Souza, síndico. 11h20 · Contas')
    expect(within(entry).getByRole('link', { name: 'Abrir em Contas' })).toHaveAttribute('href', '/accounts')

    const yesterday = within(screen.getByRole('list', { name: 'Alterações no prédio, Ontem, terça-feira, 15 de dezembro' })).getByRole('listitem')
    expect(yesterday).toHaveTextContent('Abriu o chamado Lâmpada queimada')
    expect(yesterday).toHaveTextContent('Bruno Reis, morador, pelo WhatsApp. 15h00 · Chamados')
    expect(within(yesterday).getByRole('link', { name: 'Abrir em Chamados' })).toHaveAttribute('href', '/tickets/t1')

    const monday = within(screen.getByRole('list', { name: 'Alterações no prédio, Segunda-feira, 14 de dezembro' })).getByRole('listitem')
    expect(monday).toHaveTextContent('Encerrou a enquete Trocar o piso?')
    expect(monday).toHaveTextContent('Sistema, automático. 06h00 · Enquetes')
    expect(monday).not.toHaveTextContent('Encerrada em')
  })

  it('on a wide screen is one table divided by day, with the hour, who, what was done and what changed', async () => {
    everyQuery()
    fakeAudit({
      'GET /audit/changes': [
        change('c1', { at: '2026-12-16T14:20:00Z' }),
        change('c2', { at: '2026-12-16T12:00:00Z', subject: 'Água', action: 'Modified', fields: [{ field: 'Title', before: 'Agua', after: 'Água' }] }),
        change('c3', { at: '2026-12-15T12:00:00Z', subject: 'Luz' }),
      ],
    })
    renderAudit('Manager')

    const table = await screen.findByRole('table', { name: 'Alterações no prédio' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Hora', 'Quem', 'O que fez', 'O que mudou', 'Abrir', 'Hoje, quarta-feira, 16 de dezembro', 'Ontem, terça-feira, 15 de dezembro',
    ])
    const rows = within(table).getAllByRole('row').slice(1).map((row) => row.textContent)
    expect(rows[0]).toBe('Hoje, quarta-feira, 16 de dezembro')
    expect(rows[1]).toBe('11h20Paula SouzaSíndicoEnviou o aviso Portão em consertoAvisos')
    expect(rows[2]).toContain('Mudou o aviso ÁguaAvisosTítulo Agua →mudou para Água')
    expect(rows[3]).toBe('Ontem, terça-feira, 15 de dezembro')
    expect(within(table).getAllByRole('link', { name: 'Abrir em Avisos' })).toHaveLength(3)
    expect(screen.queryByRole('list', { name: /Alterações no prédio/ })).not.toBeInTheDocument()
  })

  it('asks the server for who, the screen, the action and the text, over every record and from the first page', async () => {
    const calls = fakeAudit({ 'GET /audit/changes': [change('c1')] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?page=3')
    await screen.findByText('Portão em conserto')
    expect(asked(calls, 'changes')).toEqual([`page=3&${opening}`])

    await choose(user, 'Quem', 'Síndico e subsíndico')
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe(`page=1&${opening}&role=Manager&role=DeputyManager`))
    await choose(user, 'Tela', 'Contas')
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe(`page=1&${opening}&role=Manager&role=DeputyManager&entity=LedgerEntry&entity=StatementImport&entity=FindingReview&entity=StoredFile`))
    await choose(user, 'Ação', 'Removeu ou cancelou')
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toContain('&entity=StoredFile&action=Ended'))
    expect(screen.getByLabelText('address')).toHaveTextContent('/audit?who=management&screen=accounts&action=Ended')

    await choose(user, 'Quem', 'Todas as pessoas')
    await choose(user, 'Tela', 'Todas as telas')
    await choose(user, 'Ação', 'Alterou')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Pessoa, item ou valor' }), { target: { value: ' R$ 310,00 ' } })
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe(`page=1&${opening}&action=Changed&q=R%24+310%2C00`))
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('1 registro')
  })

  it('asks for today, for the year, or for the dates set by hand', async () => {
    const calls = fakeAudit({ 'GET /audit/changes': [change('c1')] })
    const user = userEvent.setup()
    renderAudit('Manager')
    await screen.findByText('Portão em conserto')

    await choose(user, 'Período', 'Hoje')
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe('page=1&from=2026-12-16&to=2026-12-16'))
    await choose(user, 'Período', 'Este ano')
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe('page=1&from=2026-01-01&to=2026-12-16'))
    expect(screen.queryByLabelText('De')).not.toBeInTheDocument()

    await choose(user, 'Período', 'Escolher datas')
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe('page=1'))
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-12-10' } })
    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe('page=1&from=2026-12-01&to=2026-12-10'))
    expect(screen.getByLabelText('address')).toHaveTextContent('/audit?period=custom&from=2026-12-01&to=2026-12-10')

    // Back to a ready period, the dates set by hand leave the address.
    await choose(user, 'Período', 'Últimos 30 dias')
    await waitFor(() => expect(screen.getByLabelText('address')).toHaveTextContent(/\/audit$/))
  })

  it('clears every filter and the search at once, staying in the tab', async () => {
    const calls = fakeAudit({ 'GET /audit/changes': [] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?period=today&who=staff&screen=notices&action=Added&q=portao&page=2')

    expect(await screen.findByText('Nenhum registro com esses filtros.')).toBeInTheDocument()
    expect(asked(calls, 'changes')).toEqual(['page=2&from=2026-12-16&to=2026-12-16&role=Staff&entity=Notice&action=Added&q=portao'])
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('0 registros')
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))

    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe(`page=1&${opening}`))
    expect(screen.getByLabelText('address')).toHaveTextContent(/\/audit$/)
    expect(screen.getByRole('searchbox', { name: 'Pessoa, item ou valor' })).toHaveValue('')
  })

  it('a screen, an action, a person or a period the site does not know, as from an old link, never reaches the server', async () => {
    const calls = fakeAudit({ 'GET /audit/changes': [change('c1')] })
    renderAudit('Manager', '/audit?screen=spaceship&action=Deleted&who=nobody&period=century&kind=Notice')

    await screen.findByText('Portão em conserto')
    expect(asked(calls, 'changes')).toEqual([`page=1&${opening}`])
    expect(screen.getByRole('combobox', { name: 'Tela' })).toHaveTextContent('Todas as telas')
    expect(screen.getByRole('combobox', { name: 'Ação' })).toHaveTextContent('Todas as ações')
  })

  it('keeps more than three values behind a button, and says what was taken out', async () => {
    fakeAudit({
      'GET /audit/changes': [change('c1', { entity: 'CommonArea', entityId: 'a1', action: 'Modified', subject: 'Salão de festas', fields: [
        { field: 'BookingMaxPerMonth', before: 2, after: 1 }, { field: 'BookingNeedsApproval', before: false, after: true },
        { field: 'Capacity', before: 40, after: null }, { field: 'Hours', before: '8h às 22h', after: '8h às 20h' }, { field: 'Rules', before: null, after: 'Sem som alto' },
      ] })],
    })
    const user = userEvent.setup()
    renderAudit('Manager')

    const line = await screen.findByRole('listitem')
    expect(line).toHaveTextContent('Reservas por mês 2 →mudou para 1')
    expect(line).toHaveTextContent('Reserva precisa de aprovação não →mudou para sim')
    expect(line).toHaveTextContent('Capacidade 40 (removido)')
    expect(line).not.toHaveTextContent('Horário')
    expect(within(line).getByRole('link', { name: 'Abrir em Áreas comuns' })).toHaveAttribute('href', '/areas/a1')

    await user.click(within(line).getByRole('button', { name: 'Mais 2 dados' }))
    expect(line).toHaveTextContent('Horário 8h às 22h →mudou para 8h às 20h')
    expect(line).toHaveTextContent('Regras Sem som alto')
    expect(within(line).queryByRole('button', { name: /Mais/ })).not.toBeInTheDocument()
  })

  it('says one more value in the singular', async () => {
    fakeAudit({
      'GET /audit/changes': [change('c1', { action: 'Modified', fields: ['Title', 'Body', 'Urgent', 'Notes'].map((field) => ({ field, before: 'a', after: 'b' })) })],
    })
    renderAudit('Manager')
    expect(await screen.findByRole('button', { name: 'Mais 1 dado' })).toBeInTheDocument()
  })

  it('shows what one action did to many things as one line, and no link for what was removed', async () => {
    fakeAudit({
      'GET /audit/changes': [
        change('c1', { entity: 'StatementImport', subject: 'extrato-dezembro.csv', at: '2026-12-16T13:30:01Z' }),
        change('c2', { entity: 'LedgerEntry', count: 28, entityId: null, subject: null, at: '2026-12-16T13:30:00Z' }),
        change('c3', { entity: 'Membership', action: 'Deleted', subject: null, personName: 'Sérgio Pinto', removed: true, at: '2026-12-16T12:00:00Z',
          fields: [{ field: 'Role', before: 'Resident', after: null }] }),
        change('c4', { entity: 'Ticket', entityId: 't9', subject: 'Chamado apagado', removed: true, at: '2026-12-16T11:00:00Z' }),
      ],
    })
    renderAudit('Manager')

    const [imported, entries, left, gone] = await screen.findAllByRole('listitem')
    expect(imported).toHaveTextContent('Importou o extrato extrato-dezembro.csv')
    expect(entries).toHaveTextContent('Adicionou 28 lançamentos')
    expect(within(entries!).getByRole('link', { name: 'Abrir em Contas' })).toHaveAttribute('href', '/accounts')
    expect(left).toHaveTextContent('Removeu do prédio Sérgio Pinto')
    expect(left).toHaveTextContent('Papel Morador (removido)')
    expect(within(left!).queryByRole('link')).not.toBeInTheDocument()
    expect(gone).toHaveTextContent('Abriu o chamado Chamado apagado')
    expect(within(gone!).queryByRole('link')).not.toBeInTheDocument()
  })

  it('goes through the pages of twenty with the total, keeping the filters and the page in the address', async () => {
    const calls = fakeApi({ 'GET /audit/changes': { total: 56, items: [change('c1')] } })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?who=staff')

    await screen.findByText('Portão em conserto')
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('56 registros')
    const pages = screen.getByRole('navigation', { name: 'Páginas da auditoria' })
    expect(pages).toHaveTextContent('1 de 3')
    await user.click(within(pages).getByRole('button', { name: 'Próxima página' }))

    await waitFor(() => expect(asked(calls, 'changes').at(-1)).toBe(`page=2&${opening}&role=Staff`))
    expect(screen.getByLabelText('address')).toHaveTextContent('/audit?who=staff&page=2')
  })

  it('says so when a page past the last one is opened', async () => {
    fakeApi({ 'GET /audit/changes': { total: 21, items: [] } })
    renderAudit('Manager', '/audit?page=5')
    expect(await screen.findByText('Nenhum registro nesta página.')).toBeInTheDocument()
  })

  it('says when the server fails', async () => {
    fakeApi({ 'GET /audit/changes': () => ({ status: 500 }) })
    renderAudit('Manager')
    expect(await screen.findByText('Algo deu errado. Tente de novo.')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('on a phone keeps the filters in a sheet, with how many are on and how many records they leave', async () => {
    everyQuery()
    fakeAudit({ 'GET /audit/changes': [change('c1'), change('c2')] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?who=staff&action=Added&q=portao')

    await screen.findByRole('table', { name: 'Alterações no prédio' })
    expect(screen.queryByRole('combobox', { name: 'Quem' })).not.toBeInTheDocument()
    const open = screen.getByRole('button', { name: /Filtros/ })
    expect(open).toHaveTextContent('2')
    await user.click(open)

    const sheet = await screen.findByRole('dialog', { name: 'Filtros' })
    expect(within(sheet).getByRole('combobox', { name: 'Período' })).toHaveTextContent('Últimos 30 dias')
    expect(within(sheet).getByRole('combobox', { name: 'Quem' })).toHaveTextContent('Equipe')
    expect(within(sheet).getByRole('button', { name: 'Ver 2 registros' })).toBeInTheDocument()
  })
})

describe('audit of the reads', () => {
  it('shows who opened which personal data, by day, with how many times in the day', async () => {
    const calls = fakeAudit({
      'GET /audit/access-log': [
        read('a1', { resource: 'conversation', fields: 'messages', at: '2026-12-16T14:18:00Z' }),
        read('a2', { actorName: 'Camila Rocha', actorRole: 'Staff', resource: 'member_list', resourceId: 'c1', resourceName: null, fields: 'email,name,phone', times: 3, at: '2026-12-16T12:02:00Z' }),
        read('a3', { times: 2, at: '2026-12-15T20:50:00Z' }),
        read('a4', { actorUserId: 'admin', actorName: 'Atendimento Pampa Devs', actorRole: 'Admin', resource: 'condo', resourceId: 'c1', resourceName: null, fields: 'admin_entry', at: '2026-12-11T19:40:00Z' }),
      ],
    })
    renderAudit('Manager', '/audit?tab=reads')

    const [conversation, list] = within(await screen.findByRole('list', { name: 'Acessos a dados pessoais, Hoje, quarta-feira, 16 de dezembro' })).getAllByRole('listitem')
    expect(asked(calls, 'access-log')).toEqual([`page=1&${opening}`])
    expect(calls.some((call) => call.path.startsWith('/audit/changes'))).toBe(false)
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('4 registros')
    expect(conversation).toHaveTextContent('Leu a conversa de Marina Dias')
    expect(conversation).toHaveTextContent('A conversa inteira')
    expect(conversation).toHaveTextContent('Paula Souza, síndico. 11h18')
    expect(within(conversation!).getByRole('link', { name: 'Abrir em Conversas' })).toHaveAttribute('href', '/conversations/u2')
    expect(list).toHaveTextContent('Viu a lista de pessoas')
    expect(list).toHaveTextContent('E-mail, nome e celular')
    expect(list).toHaveTextContent('Camila Rocha, equipe do síndico. 09h02 · 3 vezes no dia')

    const record = within(screen.getByRole('list', { name: 'Acessos a dados pessoais, Ontem, terça-feira, 15 de dezembro' })).getByRole('listitem')
    expect(record).toHaveTextContent('Abriu o cadastro de Marina Dias')
    expect(record).toHaveTextContent('2 vezes no dia')
    expect(within(record).getByRole('link', { name: 'Abrir em Pessoas' })).toHaveAttribute('href', '/people')

    const entry = within(screen.getByRole('list', { name: 'Acessos a dados pessoais, Sexta-feira, 11 de dezembro' })).getByRole('listitem')
    expect(entry).toHaveTextContent('Entrou no prédio')
    expect(entry).toHaveTextContent('Entrou para dar suporte')
    expect(entry).toHaveTextContent('Atendimento Pampa Devs, administrador do serviço. 16h40')
    expect(within(entry).queryByRole('link')).not.toBeInTheDocument()
  })

  it('on a wide screen is a table with what was opened and the data seen', async () => {
    everyQuery()
    fakeAudit({ 'GET /audit/access-log': [read('a1', { times: 2, at: '2026-12-16T14:18:00Z' })] })
    renderAudit('Manager', '/audit?tab=reads')

    const table = await screen.findByRole('table', { name: 'Acessos a dados pessoais' })
    expect(within(table).getAllByRole('columnheader').slice(0, 5).map((header) => header.textContent)).toEqual(['Hora', 'Quem', 'O que abriu', 'Dados vistos', 'Abrir'])
    expect(within(table).getAllByRole('row')[2]).toHaveTextContent('11h18Paula SouzaSíndicoAbriu o cadastro de Marina Dias2 vezes no diaE-mail e celular')
  })

  it('asks the server for who, what was opened and the name, over every record', async () => {
    const calls = fakeAudit({ 'GET /audit/access-log': [read('a1')] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?tab=reads&what=spaceship')
    await screen.findByText('Marina Dias')
    expect(asked(calls, 'access-log')).toEqual([`page=1&${opening}`])
    expect(screen.queryByRole('combobox', { name: 'Tela' })).not.toBeInTheDocument()

    await choose(user, 'O que abriu', 'Conversa com a assistente')
    await choose(user, 'Quem', 'Administrador do serviço')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Nome da pessoa' }), { target: { value: 'marina' } })

    await waitFor(() => expect(asked(calls, 'access-log').at(-1)).toBe(`page=1&${opening}&role=Admin&resource=conversation&q=marina`))
    expect(screen.getByLabelText('address')).toHaveTextContent('/audit?tab=reads&what=conversation&who=admin&q=marina')
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    await waitFor(() => expect(screen.getByLabelText('address')).toHaveTextContent(/\/audit\?tab=reads$/))
  })

  it('says when no record is left', async () => {
    fakeAudit({ 'GET /audit/access-log': [] })
    renderAudit('Manager', '/audit?tab=reads')
    expect(await screen.findByText('Nenhum registro com esses filtros.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Páginas da auditoria' })).not.toBeInTheDocument()
  })

  it('goes to the reads and back, each from its first page and without the filters of the other', async () => {
    const calls = fakeAudit({ 'GET /audit/changes': [change('c1')], 'GET /audit/access-log': [read('a1')] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?who=staff&screen=notices&page=2')
    await screen.findByText('Portão em conserto')

    await user.click(screen.getByRole('tab', { name: 'Acessos a dados pessoais' }))
    expect(await screen.findByText('Marina Dias')).toBeInTheDocument()
    expect(screen.getByLabelText('address')).toHaveTextContent(/\/audit\?tab=reads$/)
    expect(asked(calls, 'access-log')).toEqual([`page=1&${opening}`])

    await user.click(screen.getByRole('tab', { name: 'Alterações' }))
    expect(await screen.findByText('Portão em conserto')).toBeInTheDocument()
    expect(screen.getByLabelText('address')).toHaveTextContent(/\/audit$/)
  })
})

describe('who reads the audit', () => {
  it.each(['DeputyManager', 'Staff', 'Counselor', 'Resident'] as const)('is only for the manager: %s is told so and asks the server for nothing', async (role) => {
    const calls = fakeAudit({ 'GET /audit/changes': [change('c1')], 'GET /audit/access-log': [read('a1')] })
    renderAudit(role, '/audit?tab=reads')

    expect(screen.getByText('Só o síndico vê a auditoria do prédio.')).toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(calls).toEqual([])
  })
})
