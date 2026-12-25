import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { AccessLogEntry, RecordedChange, Role } from '../../api/types'
import { MeContext, withPermissions } from '../../app/session/me'
import { choose, fakeApi, me } from '../../test/server'
import { SiteTheme } from '../../theme/SiteTheme'
import { AuditPage } from './AuditPage'

const members = [
  { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.com', role: 'Manager', phone: null },
  { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.com', role: 'Resident', phone: null },
]

/** The audit answers a page with its total; a test gives only the records of the page. */
function fakeAudit(routes: Record<string, object>) {
  return fakeApi(Object.fromEntries(Object.entries(routes).map(([route, answer]) =>
    [route, route.includes('/audit/') && Array.isArray(answer) ? { total: answer.length, items: answer } : answer])))
}

function read(id: string, overrides: Partial<AccessLogEntry> = {}): AccessLogEntry {
  return { id, actorUserId: 'u1', actorName: 'Paula Souza', actorRole: 'Manager', resourceName: 'Marina Dias', source: 'api', resource: 'member', resourceId: 'u2', fields: 'email,phone', at: '2026-12-08T15:30:00Z', ...overrides }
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
function renderAudit(role: Role, path = '/audit?tab=reads') {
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

describe('audit of the reads', () => {
  it('shows who opened which personal data, with names, where from and when', async () => {
    fakeAudit({
      'GET /audit/access-log': [
        read('a1'),
        read('a2', { actorUserId: 'admin', resource: 'condo', resourceId: 'c1', fields: 'admin_entry', at: '2026-12-07T12:00:00Z' }),
        read('a3', { actorUserId: null, source: 'conversation', fields: 'phone' }),
      ],
      'GET /members': members,
    })
    renderAudit('Manager')

    expect(screen.getByRole('heading', { level: 1, name: 'Auditoria' })).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: 'Acessos a dados pessoais' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('08/12/2026 às 12:30')
    expect(await within(rows[0]!).findByText('Paula Souza')).toBeInTheDocument()
    expect(rows[0]).toHaveTextContent('pelo site')
    expect(rows[0]).toHaveTextContent('Pessoa · Marina Dias')
    expect(rows[0]).toHaveTextContent('e-mail, celular')
    expect(rows[1]).toHaveTextContent('Administrador do serviço')
    expect(rows[1]).toHaveTextContent('Condomínio · Residencial Jacarandá')
    expect(rows[1]).toHaveTextContent('entrada do administrador do serviço')
    expect(rows[2]).toHaveTextContent('Sistema')
    expect(rows[2]).toHaveTextContent('pelo WhatsApp')
    // On a phone the same reads come as a list, each in one sentence.
    expect(screen.getByRole('list', { name: 'Acessos a dados pessoais' })).toHaveTextContent('Paula Souza abriu Pessoa · Marina Dias')
  })

  it('narrows the reads by what is typed and by who opened them', async () => {
    fakeAudit({
      'GET /audit/access-log': [read('a1'), read('a2', { actorUserId: 'u2', resourceId: 'u1', fields: 'name' })],
      'GET /members': members,
    })
    const user = userEvent.setup()
    renderAudit('Manager')

    const table = await screen.findByRole('table', { name: 'Acessos a dados pessoais' })
    await within(table).findByText('Marina Dias')
    expect(within(table).getAllByRole('row')).toHaveLength(3)

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por pessoa ou dado' }), 'celular')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    expect(within(table).getByText('Paula Souza')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar por pessoa ou dado' }))
    await choose(user, 'Quem', 'Marina Dias')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    expect(within(table).getByText('nome')).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por pessoa ou dado' }), 'e-mail')
    expect(await screen.findAllByText('Nenhum registro com esse filtro.')).toHaveLength(1)
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/audit?tab=reads&who=Marina+Dias&q=e-mail')
  })

  it('a link with the filters opens the reads already narrowed, and one with a person not on the page shows everyone', async () => {
    fakeAudit({
      'GET /audit/access-log': [read('a1'), read('a2', { actorUserId: 'u2', resourceId: 'u1', fields: 'name' })],
      'GET /members': members,
    })
    renderAudit('Manager', '/audit?tab=reads&who=Marina+Dias')
    const table = await screen.findByRole('table', { name: 'Acessos a dados pessoais' })
    await within(table).findByText('nome')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('combobox', { name: 'Quem' })).toHaveTextContent('Marina Dias')
  })

  it('a person who is not on the page, as from an old link, is no filter', async () => {
    fakeAudit({ 'GET /audit/access-log': [read('a1'), read('a2', { actorUserId: 'u2', resourceId: 'u1', fields: 'name' })], 'GET /members': members })
    renderAudit('Manager', '/audit?tab=reads&who=Beto+Reis')
    const table = await screen.findByRole('table', { name: 'Acessos a dados pessoais' })
    await within(table).findByText('Marina Dias')
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(screen.getByRole('combobox', { name: 'Quem' })).toHaveTextContent('Todos')
  })

  it('a new page of reads keeps the search and lets go of the person chosen in the page before', async () => {
    const full = Array.from({ length: 50 }, (_, i) => read(`a${i}`))
    fakeAudit({
      'GET /audit/access-log?page=1&pageSize=50': full,
      'GET /audit/access-log?page=2&pageSize=50': [read('b1', { fields: 'name' })],
      'GET /members': members,
    })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?tab=reads&who=Paula+Souza&q=celular')
    await screen.findByRole('table', { name: 'Acessos a dados pessoais' })

    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/audit?tab=reads&q=celular&page=2')
  })

  it('asks for the next page when this one is full, and keeps the page in the address', async () => {
    const full = Array.from({ length: 50 }, (_, i) => read(`a${i}`))
    const calls = fakeAudit({
      'GET /audit/access-log?page=1&pageSize=50': full,
      'GET /audit/access-log?page=2&pageSize=50': [read('b1', { fields: 'name' })],
      'GET /members': members,
    })
    const user = userEvent.setup()
    renderAudit('Manager')

    const pages = await screen.findByRole('navigation', { name: 'Páginas da auditoria' })
    await user.click(within(pages).getByRole('button', { name: 'Ir para a página 2' }))

    expect(await screen.findByText('nome', { selector: 'td' })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/audit?tab=reads&page=2')
    expect(calls.map((c) => c.path)).toContain('/audit/access-log?page=2&pageSize=50')
    // The last page is not full, so there is no page after it.
    expect(within(screen.getByRole('navigation', { name: 'Páginas da auditoria' })).queryByRole('button', { name: 'Ir para a página 3' })).not.toBeInTheDocument()
  })

  it('says when nothing was recorded', async () => {
    fakeAudit({ 'GET /audit/access-log': [], 'GET /members': members })
    renderAudit('Manager')

    expect(await screen.findByText('Nenhum acesso a dados pessoais foi registrado ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Páginas da auditoria' })).not.toBeInTheDocument()
  })

  it('is only for the manager: the team does not ask for the log', async () => {
    const calls = fakeAudit({ 'GET /audit/access-log': [read('a1')], 'GET /members': members })
    renderAudit('Staff')

    expect(screen.getByText('Só o síndico vê a auditoria do prédio.')).toBeInTheDocument()
    expect(calls.some((c) => c.path.startsWith('/audit'))).toBe(false)
  })
})

describe('audit of the changes', () => {
  it('opens first, with what was created, edited and removed and each value before and after', async () => {
    const calls = fakeAudit({
      'GET /audit/changes': [
        change('c1'),
        change('c2', { entity: 'CommonArea', action: 'Modified', subject: 'Salão', fields: [{ field: 'Hours', before: '8h às 22h', after: '8h às 20h' }, { field: 'Capacity', before: null, after: 40 }] }),
        change('c3', { entity: 'Membership', action: 'Deleted', subject: null, personName: 'Marina Dias', fields: [{ field: 'Role', before: 'Staff', after: null }] }),
        change('c4', { actorUserId: null, actorName: null, source: 'system', entity: 'Notice', action: 'Modified', fields: [{ field: 'WithdrawnAt', before: null, after: '2026-12-08T15:30:00Z' }] }),
      ],
    })
    renderAudit('Manager', '/audit')

    const table = await screen.findByRole('table', { name: 'Alterações no prédio' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('08/12/2026 às 12:30')
    expect(rows[0]).toHaveTextContent('Paula Souzapelo siteCriouAviso · Portão em conserto')
    expect(rows[1]).toHaveTextContent('AlterouÁrea comum · Salão')
    expect(within(rows[1]!).getByText('Horário: de 8h às 22h para 8h às 20h')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('Capacidade: de vazio para 40')).toBeInTheDocument()
    expect(rows[2]).toHaveTextContent('RemoveuPessoa do prédio · Marina DiasPapel: Equipe do síndico')
    // What ends something is the verb, not one more value.
    expect(rows[3]).toHaveTextContent('SistemaautomáticoRetirouAviso · Portão em conserto')
    expect(rows[3]).not.toHaveTextContent('WithdrawnAt')
    expect(calls.some((c) => c.path.startsWith('/audit/access-log'))).toBe(false)
  })

  it('asks the server for one kind of thing, from its first page', async () => {
    const calls = fakeAudit({
      'GET /audit/changes?page=2&pageSize=50': [change('c1')],
      'GET /audit/changes?page=1&pageSize=50&entity=Survey': [],
    })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?page=2')
    await screen.findByRole('table', { name: 'Alterações no prédio' })

    await choose(user, 'O quê', 'Pesquisa')
    expect(await screen.findByText('Nenhum registro com esse filtro.')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/audit?kind=Survey')
    expect(calls.at(-1)!.path).toBe('/audit/changes?page=1&pageSize=50&entity=Survey')
  })

  it('searches the changes of the page by who, what or value', async () => {
    fakeAudit({ 'GET /audit/changes': [change('c1'), change('c2', { actorName: 'Beto Reis', subject: 'Água' })] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit')
    const table = await screen.findByRole('table', { name: 'Alterações no prédio' })

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por pessoa ou alteração' }), 'agua')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    expect(within(table).getByText('Beto Reis')).toBeInTheDocument()
  })

  it('keeps the search and the page in the address, since the search looks only at the page on the screen', async () => {
    fakeAudit({ 'GET /audit/changes?page=2&pageSize=50': [change('c1'), change('c2', { actorName: 'Beto Reis', subject: 'Água' })] })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit?page=2')
    const table = await screen.findByRole('table', { name: 'Alterações no prédio' })

    await user.type(screen.getByRole('searchbox', { name: 'Buscar por pessoa ou alteração' }), 'agua')
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/audit?page=2&q=agua')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
  })

  it('a kind of thing the screen does not know, as from an old link, never reaches the server', async () => {
    const calls = fakeAudit({ 'GET /audit/changes': [change('c1')] })
    renderAudit('Manager', '/audit?kind=Spaceship')
    await screen.findByRole('table', { name: 'Alterações no prédio' })
    expect(calls.map((c) => c.path)).toEqual(['/audit/changes?page=1&pageSize=50'])
    expect(screen.getByRole('combobox', { name: 'O quê' })).toHaveTextContent('Tudo')
  })

  it('goes to the reads and back, each from its first page', async () => {
    fakeAudit({ 'GET /audit/changes': [], 'GET /audit/access-log': [read('a1')], 'GET /members': members })
    const user = userEvent.setup()
    renderAudit('Manager', '/audit')
    expect(await screen.findByText('Nenhuma alteração foi registrada ainda.')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Acessos a dados pessoais' }))
    expect(await screen.findByRole('table', { name: 'Acessos a dados pessoais' })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent('/audit?tab=reads')
    await user.click(screen.getByRole('tab', { name: 'Alterações' }))
    expect(screen.getByRole('status', { name: 'address' })).toHaveTextContent(/^\/audit$/)
  })
})
