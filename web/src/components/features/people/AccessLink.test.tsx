import { screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '../../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'

// 01:30 UTC is still the day before in Brasília, where the date is shown.
const expiresAt = '2026-12-24T01:30:00Z'
const marina = { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '5551999990000', inOtherCondos: false }
const jorge = { userId: 'u3', name: 'Jorge Lima', email: 'jorge@predio.test', role: 'Counselor', phone: null, inOtherCondos: true }
const carla = { userId: 'u4', name: 'Carla Mendes', email: 'carla@predio.test', role: 'Manager', phone: null, inOtherCondos: false }
const paula = { userId: 'u1', name: 'Paula Souza', email: 'paula@exemplo.com', role: 'Manager', phone: null, inOtherCondos: false }

function people(role: Role, routes: Record<string, unknown> = {}) {
  signIn()
  return fakeApi({ 'GET /me': me(role), 'GET /members': [paula, marina, jorge, carla], 'GET /units': [], ...routes })
}

/** Opens the access link of a person from the menu of their line. */
async function openLink(user: UserEvent, name: string) {
  await user.click(await screen.findByRole('button', { name: `Mais ações de ${name}` }))
  await user.click(await screen.findByRole('menuitem', { name: 'Link de acesso' }))
  return screen.getByRole('region', { name: `Link de acesso de ${name}` })
}

// The tests run at the root; the built panel is served under /app.
beforeEach(() => vi.stubEnv('BASE_URL', '/app/'))
afterEach(() => vi.unstubAllEnvs())

describe('the access link of a person', () => {
  it('is generated with the token after the #, under the address of the panel, and copied', async () => {
    const calls = people('Manager', { 'POST /members/u2/access-link': { token: 'tok-123', expiresAt } })
    const user = userEvent.setup()
    renderAt('/people')

    const panel = await openLink(user, 'Marina Dias')
    await user.click(within(panel).getByRole('button', { name: 'Gerar link de acesso' }))

    const link = `${location.origin}/app/access#tok-123`
    expect(await within(panel).findByLabelText('Link de acesso')).toHaveValue(link)
    expect(within(panel).getByLabelText('Link de acesso')).toHaveAttribute('readonly')
    expect(within(panel).getByText('Válido até 23/12/2026.')).toBeInTheDocument()
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['/members/u2/access-link'])

    await user.click(within(panel).getByRole('button', { name: 'Copiar' }))
    expect(await within(panel).findByRole('status')).toHaveTextContent('Copiado')
    expect(await navigator.clipboard.readText()).toBe(link)
  })

  it('goes to the WhatsApp of the person with the link in the message', async () => {
    people('Manager', { 'POST /members/u2/access-link': { token: 'tok-123', expiresAt } })
    const user = userEvent.setup()
    renderAt('/people')

    const panel = await openLink(user, 'Marina Dias')
    await user.click(within(panel).getByRole('button', { name: 'Gerar link de acesso' }))

    const message = `Olá, Marina Dias! Aqui está seu link para criar sua senha no painel do prédio: ${location.origin}/app/access#tok-123`
    const whatsapp = await within(panel).findByRole('link', { name: 'Enviar pelo WhatsApp' })
    expect(whatsapp).toHaveAttribute('href', `https://wa.me/5551999990000?text=${encodeURIComponent(message)}`)
    expect(whatsapp).toHaveAttribute('target', '_blank')
  })

  it('offers no WhatsApp to a person without a phone, and adds the slash the base may lack', async () => {
    vi.stubEnv('BASE_URL', '/painel')
    people('Manager', { 'POST /members/u4/access-link': { token: 'tok-456', expiresAt } })
    const user = userEvent.setup()
    renderAt('/people')

    const panel = await openLink(user, 'Carla Mendes')
    await user.click(within(panel).getByRole('button', { name: 'Gerar link de acesso' }))

    expect(await within(panel).findByLabelText('Link de acesso')).toHaveValue(`${location.origin}/painel/access#tok-456`)
    expect(within(panel).queryByRole('link', { name: 'Enviar pelo WhatsApp' })).not.toBeInTheDocument()
  })

  it('shows the refusal of the server', async () => {
    people('Manager', {
      'POST /members/u2/access-link': () => ({ status: 409, body: { title: 'Esta pessoa também é de outro condomínio. Ela pode entrar pelo Google ou pedir o link à equipe de lá.', error_code: 'members.link_other_condo' } }),
    })
    const user = userEvent.setup()
    renderAt('/people')

    const panel = await openLink(user, 'Marina Dias')
    await user.click(within(panel).getByRole('button', { name: 'Gerar link de acesso' }))

    expect(await within(panel).findByRole('alert')).toHaveTextContent('Esta pessoa também é de outro condomínio.')
    expect(within(panel).queryByLabelText('Link de acesso')).not.toBeInTheDocument()
  })

  it('is not generated for a person of another condo too, and says why', async () => {
    const calls = people('Manager')
    const user = userEvent.setup()
    renderAt('/people')

    // The reason is written out and describes the button, so it reaches the keyboard and a screen reader, not only the pointer.
    const panel = await openLink(user, 'Jorge Lima')
    const generate = within(panel).getByRole('button', { name: 'Gerar link de acesso' })
    const why = 'Esta pessoa também é de outro condomínio. Ela entra de outro jeito ou pede o link à equipe de lá.'
    expect(generate).toBeDisabled()
    expect(within(panel).getByText(why)).toBeVisible()
    expect(generate).toHaveAccessibleDescription(why)
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('is not generated by the team for the manager, nor by a person for themself', async () => {
    people('Staff')
    const user = userEvent.setup()
    renderAt('/people')

    const manager = await openLink(user, 'Carla Mendes')
    const generate = within(manager).getByRole('button', { name: 'Gerar link de acesso' })
    expect(generate).toBeDisabled()
    expect(within(manager).getByText('Só quem pode dar o papel desta pessoa gera o link de acesso dela.')).toBeVisible()
    expect(generate).toHaveAccessibleDescription('Só quem pode dar o papel desta pessoa gera o link de acesso dela.')
    await user.click(within(manager).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('region', { name: 'Link de acesso de Carla Mendes' })).not.toBeInTheDocument()

    const self = await openLink(user, 'Paula Souza')
    expect(within(self).getByRole('button', { name: 'Gerar link de acesso' })).toBeDisabled()
    expect(within(self).getByRole('button', { name: 'Gerar link de acesso' })).toHaveAccessibleDescription('Você cria a sua senha em Minha conta.')
  })

  it('says how to copy the link by hand when the device does not let it be copied', async () => {
    people('Manager', { 'POST /members/u2/access-link': { token: 'tok-123', expiresAt } })
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))
    renderAt('/people')

    const panel = await openLink(user, 'Marina Dias')
    await user.click(within(panel).getByRole('button', { name: 'Gerar link de acesso' }))
    await user.click(await within(panel).findByRole('button', { name: 'Copiar' }))

    expect(await within(panel).findByRole('alert')).toHaveTextContent('Não deu para copiar. Selecione o link e copie.')
    expect(within(panel).queryByRole('status')).not.toBeInTheDocument()
  })

  it('the team generates it for a resident', async () => {
    people('Staff', { 'POST /members/u2/access-link': { token: 'tok-123', expiresAt } })
    const user = userEvent.setup()
    renderAt('/people')

    const panel = await openLink(user, 'Marina Dias')
    expect(within(panel).getByRole('button', { name: 'Gerar link de acesso' })).toBeEnabled()
  })

  it('is not offered to who only reads the people', async () => {
    people('Counselor')
    renderAt('/people')

    expect(await screen.findByText('Marina Dias')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mais ações de/ })).not.toBeInTheDocument()
  })

  it('is offered for the person just registered', async () => {
    let registered = false
    const calls = people('Manager', {
      'POST /members': () => { registered = true; return { body: { userId: 'u5', role: 'Resident' } } },
      'GET /members': () => ({ body: registered ? [paula, marina, { userId: 'u5', name: 'Rita Alves', email: 'rita@predio.test', role: 'Resident', phone: '5551988887777', inOtherCondos: false }] : [paula, marina] }),
      'POST /members/u5/access-link': { token: 'tok-789', expiresAt },
    })
    const user = userEvent.setup()
    renderAt('/people')

    await user.click(await screen.findByRole('button', { name: 'Adicionar pessoa' }))
    await user.type(screen.getByLabelText('Nome'), 'Rita Alves')
    await user.type(screen.getByLabelText('E-mail'), 'rita@predio.test')
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(await screen.findByText('Cadastro de Rita Alves feito.')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Gerar link de acesso' }))
    expect(await screen.findByLabelText('Link de acesso')).toHaveValue(`${location.origin}/app/access#tok-789`)
    expect(screen.getByRole('link', { name: 'Enviar pelo WhatsApp' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5551988887777\?text=/)
    expect(calls.filter((c) => c.method === 'POST').map((c) => c.path)).toEqual(['/members', '/members/u5/access-link'])

    await user.click(screen.getByRole('button', { name: 'Voltar às pessoas' }))
    expect(await screen.findByRole('button', { name: 'Adicionar pessoa' })).toBeInTheDocument()
  })
})
