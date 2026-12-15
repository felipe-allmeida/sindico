import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Notice } from '../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
const notice = (id: string, title: string, body = 'Quinta, das 9h às 12h.', publishedAt = new Date().toISOString()): Notice => ({ id, title, body, publishedAt })

describe('notices', () => {
  it('a resident reads the notices and cannot write or withdraw', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização', 'Sábado de manhã.')] })
    renderAt('/notices')

    expect(await screen.findByRole('heading', { name: 'Falta de água' })).toBeInTheDocument()
    expect(screen.getByText('Quinta, das 9h às 12h.')).toBeInTheDocument()
    expect(screen.getByText('Sábado de manhã.')).toBeInTheDocument()
    // Under "Hoje", the time is enough to say when it went out.
    expect(screen.getAllByText(/^\d\d:\d\d$/)).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Escrever aviso' })).not.toBeInTheDocument()
    expect(screen.queryByText('Retirar aviso')).not.toBeInTheDocument()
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

  it('the team writes a notice on top of the list, which stays in place', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [notice('n0', 'Assembleia')], 'POST /building/notices': () => ({ status: 201, body: notice('n1', 'Falta de água') }) })
    const user = userEvent.setup()
    renderAt('/notices')

    await user.click(await screen.findByRole('button', { name: 'Escrever aviso' }))
    expect(screen.getByRole('heading', { name: 'Assembleia' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Escrever aviso' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Escreva o aviso.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Título'), 'Falta de água')
    await user.type(screen.getByLabelText('Aviso'), 'Quinta, das 9h às 12h.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), [new File(['x'], 'planta.pdf', { type: 'application/pdf' }), new File(['y'], 'foto.png', { type: 'image/png' })])
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ title: 'Falta de água', body: 'Quinta, das 9h às 12h.', files: ['planta.pdf', 'foto.png'] }))
    await waitFor(() => expect(screen.queryByLabelText('Aviso')).not.toBeInTheDocument())
  })

  it('says to whom the notice was sent and what failed, never who read it, and only to the team', async () => {
    signIn()
    const sent: Notice = { ...notice('n1', 'Obra na garagem'), attachments: [{ id: 'a1', fileName: 'planta.pdf', contentType: 'application/pdf', size: 10 }], delivery: { sent: 12, waiting: 3, failed: 2, noPhone: 1 } }
    fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [sent] })
    const first = renderAt('/notices')

    expect(await screen.findByRole('button', { name: 'planta.pdf' })).toBeInTheDocument()
    expect(screen.getByText('enviado a 12 pessoas pelo WhatsApp · 3 recebem quando escreverem · 1 sem celular')).toBeInTheDocument()
    expect(screen.getByText('2 falharam')).toBeInTheDocument()
    expect(screen.queryByText(/leram|lido por/)).not.toBeInTheDocument()
    first.unmount()

    fakeApi({ 'GET /me': me('Resident'), 'GET /building/notices': [sent] })
    renderAt('/notices')
    expect(await screen.findByRole('button', { name: 'planta.pdf' })).toBeInTheDocument()
    expect(screen.queryByText(/WhatsApp/)).not.toBeInTheDocument()
  })

  it('a notice refuses more than five files before sending', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [] })
    const user = userEvent.setup()
    renderAt('/notices')

    expect(await screen.findByText('Nenhum aviso no momento.')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Escrever aviso' }))
    await user.type(screen.getByLabelText('Título'), 'Fotos')
    await user.type(screen.getByLabelText('Aviso'), 'Seguem.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), Array.from({ length: 6 }, (_, i) => new File(['x'], `f${i}.png`, { type: 'image/png' })))
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))

    expect(screen.getByText('Um aviso leva no máximo 5 arquivos.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })
})
