import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { BuildingDocument } from '../../api/types'
import { todayISO } from '../../lib/dates'
import { choose, fakeApi, me, renderAt, signIn } from '../../test/server'

const today = todayISO()

function document(overrides: Partial<BuildingDocument> = {}): BuildingDocument {
  return { id: 'd1', title: 'Convenção do condomínio', category: 'Rules', fileName: 'convencao.pdf', contentType: 'application/pdf', size: 1_240_000, uploadedAt: `${today}T15:00:00Z`, useInAnswers: false, reading: 'NotRead', ...overrides }
}

const pdf = (name = 'laudo.pdf') => new File(['%PDF-1.7'], name, { type: 'application/pdf' })

describe('documents', () => {
  it('a resident sees the documents by category with what each file is', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/documents': [document(), document({ id: 'd2', title: 'Ata de março', category: 'Minutes', contentType: 'image/jpeg', size: 340_000 })],
    })
    renderAt('/documents')

    expect(await screen.findByRole('button', { name: 'Convenção do condomínio' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Atas', 'Convenção e regimento'])
    expect(screen.getByText(/^PDF, 1,2 MB, adicionado em \d\d\/\d\d\/\d{4}$/)).toBeInTheDocument()
    expect(screen.getByText(/^Imagem, 340 kB, adicionado em /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar documento' })).not.toBeInTheDocument()
    expect(screen.queryByText('Remover')).not.toBeInTheDocument()
  })

  it('the team adds a document and is told when the file is missing', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/documents': [], 'POST /building/documents': () => ({ status: 201, body: document() }) })
    const user = userEvent.setup()
    renderAt('/documents')

    expect(await screen.findByText('Nenhum documento ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Adicionar documento' }))
    const form = screen.getByLabelText('Título').closest('form')!
    await user.click(within(form).getByRole('button', { name: 'Adicionar documento' }))
    expect(await screen.findByText('Informe o título.')).toBeInTheDocument()
    expect(screen.getByText('Escolha um arquivo.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.type(screen.getByLabelText('Título'), 'Convenção do condomínio')
    await choose(user, 'Categoria', 'Convenção e regimento')
    await user.upload(screen.getByLabelText('Arquivo'), pdf('convencao.pdf'))
    expect(screen.queryByText('Escolha um arquivo.')).not.toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Adicionar documento' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ file: 'convencao.pdf' }))
    await waitFor(() => expect(screen.queryByLabelText('Título')).not.toBeInTheDocument())
  })

  it('the team sees how the reading went and lets the assistant answer from a document', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'GET /building/documents': [document({ useInAnswers: true, reading: 'Ready' }), document({ id: 'd2', title: 'Regimento interno' })],
      'PUT /building/documents/d2/answers': () => ({ status: 200, body: document({ id: 'd2', useInAnswers: true, reading: 'Waiting' }) }),
    })
    const user = userEvent.setup()
    renderAt('/documents')

    expect(await screen.findByText('A assistente responde moradores com este documento.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Deixar a assistente responder com ele' }))

    await waitFor(() => expect(calls.find((c) => c.path === '/building/documents/d2/answers')?.body).toEqual({ use: true }))
  })

  it('the team removes a document only after confirming', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/documents': [document()], 'PUT /building/documents/d1/remove': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/documents')

    await user.click(await screen.findByRole('button', { name: 'Remover Convenção do condomínio' }))
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Remover documento' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/documents/d1/remove')).toBe(true))
  })
})
