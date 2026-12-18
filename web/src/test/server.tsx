import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { render, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import type { Me, Role } from '../api/types'
import { SiteTheme } from '../theme/SiteTheme'
import { AppRoutes } from '../app/routing/AppRoutes'
import { session } from '../app/session/session'

type Handler = (body: unknown) => { status?: number; body?: unknown }

/** Fake API: "GET /units" → response. Records every request for the test to check. */
export function fakeApi(routes: Record<string, Handler | object>) {
  const calls: { method: string; path: string; body: unknown }[] = []
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost')
    const method = init?.method ?? 'GET'
    const path = url.pathname.replace(/^\/api/, '') + url.search
    // An uploaded file is recorded by its name, since a form cannot be compared in a test.
    const sent = init?.body
    const body = sent instanceof FormData ? formBody(sent) : sent ? JSON.parse(String(sent)) : undefined
    calls.push({ method, path, body })
    const exact = `${method} ${path}`
    const key = exact in routes ? exact : Object.keys(routes).find((k) => k === `${method} ${url.pathname.replace(/^\/api/, '')}`)
    if (!key) return new Response(JSON.stringify({ title: 'Não encontrado.', error_code: 'test.no_route' }), { status: 404 })
    const route = routes[key]!
    const result = typeof route === 'function' ? (route as Handler)(body) : { body: route }
    const status = result.status ?? 200
    return new Response(status === 204 || status === 202 ? null : JSON.stringify(result.body ?? {}), { status })
  })
  vi.stubGlobal('fetch', fetchMock)
  return calls
}

export function signIn() {
  session.set({ token: 't', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), condoId: 'c1', role: 'Manager' })
}

/**
 * The styles of the tests go to an element outside the page. jsdom applies every media query as if it matched,
 * so a part shown only on a phone or only on a wide screen would be hidden from every query; the tests read
 * the screens without styles, as a screen reader does.
 */
const unstyled = createCache({ key: 'test', container: document.createElement('div') })

export function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <CacheProvider value={unstyled}>
    <SiteTheme>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>
    </SiteTheme>
    </CacheProvider>,
  )
}

const permissions: Record<Role, string[]> = {
  Resident: ['tickets:open', 'finance:read', 'building:read', 'service:read'],
  Counselor: ['tickets:open', 'finance:read', 'building:read', 'service:read', 'units:read', 'members:read'],
  Staff: ['tickets:open', 'finance:read', 'building:read', 'service:read', 'finance:write', 'building:write', 'service:write', 'tickets:handle', 'units:read', 'members:read', 'units:write', 'members:manage'],
  Manager: ['tickets:open', 'finance:read', 'building:read', 'service:read', 'finance:write', 'building:write', 'service:write', 'tickets:handle', 'units:read', 'members:read', 'units:write', 'members:manage', 'audit:read', 'contract:write'],
}

export function me(role: Role, name = 'Paula Souza'): Me {
  return { userId: 'u1', name, condoId: 'c1', condoName: 'Residencial Jacarandá', role, permissions: permissions[role], email: 'paula@exemplo.test', phone: null, condos: [{ id: 'c1', name: 'Residencial Jacarandá', role }], hasPassword: false }
}

/** The contract of a building as the API answers it, with every measured commitment in force unless said otherwise. */
export function contractTerms(overrides: Partial<import('../api/types').Contract> = {}): import('../api/types').Contract {
  return {
    responseEnabled: true, responseHours: 4, visitsEnabled: true, visitsCount: 1, visitsPeriod: 'Week', receiptsEnabled: true,
    quotesEnabled: true, requiredQuotes: 3, obligationsEnabled: true, custom: [], updatedAt: null, ...overrides,
  }
}

/** A form as a test can compare it: a single "file" by its name, as before; otherwise the text fields and the names of the files. */
function formBody(form: FormData): unknown {
  const single = form.get('file')
  if (single instanceof File) return { file: single.name }
  const body: Record<string, unknown> = {}
  for (const [name, value] of form.entries()) {
    if (value instanceof File) body[name] = [...((body[name] as string[] | undefined) ?? []), value.name]
    else body[name] = value
  }
  return body
}

/** Picks an option of a Select of the design system as a person does: opens the list by the name of the field and clicks the option. */
export async function choose(user: UserEvent, field: string, option: string | RegExp) {
  await user.click(await screen.findByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
}

/** The options of a Select of the design system as a person sees them on opening it; the list closes again. */
export async function optionsOf(user: UserEvent, field: string): Promise<HTMLElement[]> {
  await user.click(await screen.findByRole('combobox', { name: field }))
  const options = await screen.findAllByRole('option')
  await user.keyboard('{Escape}')
  return options
}
