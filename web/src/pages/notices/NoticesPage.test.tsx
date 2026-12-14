import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Notice } from '../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const notice = (id: string, title: string, body = 'Quinta, das 9h às 12h.'): Notice => ({ id, title, body, publishedAt: new Date().toISOString() })

describe('notices', () => {
  it('a resident reads the notices and cannot write or withdraw', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/notices': [notice('n1', 'Falta de água'), notice('n2', 'Dedetização', 'Sábado de manhã.')] })
    renderAt('/notices')

    expect(await screen.findByRole('heading', { name: 'Falta de água' })).toBeInTheDocument()
    expect(screen.getByText('Quinta, das 9h às 12h.')).toBeInTheDocument()
    expect(screen.getByText('Sábado de manhã.')).toBeInTheDocument()
    expect(screen.getAllByText(/^Publicado hoje às /)).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Escrever aviso' })).not.toBeInTheDocument()
    expect(screen.queryByText('Retirar aviso')).not.toBeInTheDocument()
  })

  it('the team publishes a notice', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/notices': [], 'POST /building/notices': () => ({ status: 201, body: notice('n1', 'Falta de água') }) })
    const user = userEvent.setup()
    renderAt('/notices')

    expect(await screen.findByText('Nenhum aviso no momento.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Escrever aviso' }))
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

  it('a notice shows its files to everyone and how the sending went only to the team', async () => {
    signIn()
    const sent: Notice = { ...notice('n1', 'Obra na garagem'), attachments: [{ id: 'a1', fileName: 'planta.pdf', contentType: 'application/pdf', size: 10 }], delivery: { sent: 12, waiting: 3, failed: 0, noPhone: 2 } }
    fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [sent] })
    renderAt('/notices')

    expect(await screen.findByRole('button', { name: 'planta.pdf' })).toBeInTheDocument()
    expect(screen.getByText('WhatsApp: 12 receberam · 3 recebem quando escreverem · 2 sem celular')).toBeInTheDocument()
  })

  it('a notice refuses more than five files before sending', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Manager'), 'GET /building/notices': [] })
    const user = userEvent.setup()
    renderAt('/notices')

    await user.click(await screen.findByRole('button', { name: 'Escrever aviso' }))
    await user.type(screen.getByLabelText('Título'), 'Fotos')
    await user.type(screen.getByLabelText('Aviso'), 'Seguem.')
    await user.upload(screen.getByLabelText('Arquivos (opcional)'), Array.from({ length: 6 }, (_, i) => new File(['x'], `f${i}.png`, { type: 'image/png' })))
    await user.click(screen.getByRole('button', { name: 'Publicar para o prédio' }))

    expect(screen.getByText('Um aviso leva no máximo 5 arquivos.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })
})
