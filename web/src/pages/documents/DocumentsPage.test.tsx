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

const regimento = document({ id: 'd2', title: 'Regimento interno', fileName: 'regimento.pdf' })
const ata = document({ id: 'd3', title: 'Ata de março', fileName: 'ata.jpg', category: 'Minutes', contentType: 'image/jpeg', size: 340_000 })

describe('documents', () => {
  it('a resident sees the documents by category with what each file is', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/documents': [document(), ata] })
    renderAt('/documents')

    expect(await screen.findByRole('button', { name: 'Convenção do condomínio' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      expect.stringMatching(/^Atas 1 documento/), expect.stringMatching(/^Convenção e regimento 1 documento/),
    ])
    expect(screen.getByText(/^PDF, 1,2 MB, adicionado em \d\d\/\d\d\/\d{4}$/)).toBeInTheDocument()
    expect(screen.getByText(/^Imagem, 340 kB, adicionado em /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar documento' })).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByText('Remover')).not.toBeInTheDocument()
  })

  it('folds and unfolds a category, saying it can', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/documents': [document(), ata] })
    const user = userEvent.setup()
    renderAt('/documents')

    const group = await screen.findByRole('button', { name: /^Convenção e regimento/ })
    expect(group).toHaveAttribute('aria-expanded', 'true')
    expect(group).toHaveTextContent('Recolher')
    await user.click(group)
    expect(group).toHaveAttribute('aria-expanded', 'false')
    expect(group).toHaveTextContent('Mostrar')
    expect(screen.queryByRole('button', { name: 'Convenção do condomínio' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ata de março' })).toBeInTheDocument()

    await user.click(group)
    expect(screen.getByRole('button', { name: 'Convenção do condomínio' })).toBeInTheDocument()
  })

  it('searches by title and category, ignoring accents, and opens the categories with a match', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/documents': [document(), regimento, ata] })
    const user = userEvent.setup()
    renderAt('/documents')

    await user.click(await screen.findByRole('button', { name: /^Convenção e regimento/ }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar documento' }), 'convencao')
    expect(screen.getByRole('button', { name: 'Convenção do condomínio' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ata de março' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Convenção e regimento 2 documentos/ })).toHaveAttribute('aria-expanded', 'true')

    await user.clear(screen.getByRole('searchbox', { name: 'Buscar documento' }))
    await user.type(screen.getByRole('searchbox', { name: 'Buscar documento' }), 'orçamento')
    expect(screen.getByText('Nenhum documento combina com a busca.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Limpar a busca' }).at(-1)!)
    expect(screen.getByRole('button', { name: 'Ata de março' })).toBeInTheDocument()
  })

  it('a link with the search opens the documents already searched', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/documents': [document(), regimento, ata] })
    renderAt('/documents?q=mar%C3%A7o')

    expect(await screen.findByRole('button', { name: 'Ata de março' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar documento' })).toHaveValue('março')
    expect(screen.queryByRole('button', { name: 'Convenção do condomínio' })).not.toBeInTheDocument()
  })

  it('shows the shape of the list while it loads, and a way to try again when it fails', async () => {
    signIn()
    let fail = true
    fakeApi({
      'GET /me': me('Resident'),
      'GET /building/documents': () => (fail ? { status: 500, body: { title: 'O servidor não respondeu.', error_code: 'x' } } : { body: [document()] }),
    })
    const user = userEvent.setup()
    renderAt('/documents')

    expect(await screen.findByRole('status', { name: 'Carregando os documentos…' })).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('O servidor não respondeu.')
    fail = false
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('button', { name: 'Convenção do condomínio' })).toBeInTheDocument()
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

  it('the team opens a document in place, sees how the reading went and turns the assistant on and off', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'GET /building/documents': [document({ useInAnswers: true, reading: 'Ready' }), regimento],
      'PUT /building/documents/d2/answers': () => ({ status: 200, body: document({ id: 'd2', useInAnswers: true, reading: 'Waiting' }) }),
      'PUT /building/documents/d1/answers': () => ({ status: 200, body: document({ useInAnswers: false }) }),
    })
    const user = userEvent.setup()
    renderAt('/documents')

    const first = await screen.findByRole('button', { name: /^Convenção do condomínio/ })
    expect(first).toHaveTextContent('Assistente usa')
    expect(first).toHaveAttribute('aria-expanded', 'false')
    await user.click(first)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('A assistente responde moradores com este documento.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir o arquivo' })).toBeInTheDocument()
    const on = screen.getByRole('switch', { name: 'A assistente do WhatsApp responde com este documento' })
    expect(on).toBeChecked()
    await user.click(on)
    await waitFor(() => expect(calls.find((c) => c.path === '/building/documents/d1/answers')?.body).toEqual({ use: false }))

    // Opening another document closes the first one.
    await user.click(screen.getByRole('button', { name: /^Regimento interno/ }))
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Os moradores veem o documento, mas a assistente não responde com ele.')).toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'A assistente do WhatsApp responde com este documento' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/documents/d2/answers')?.body).toEqual({ use: true }))
  })

  it('the team asks the assistant to read again a document it could not read', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'GET /building/documents': [document({ useInAnswers: true, reading: 'Failed' })],
      'PUT /building/documents/d1/answers': () => ({ status: 200, body: document({ useInAnswers: true, reading: 'Waiting' }) }),
    })
    const user = userEvent.setup()
    renderAt('/documents')

    const row = await screen.findByRole('button', { name: /^Convenção do condomínio/ })
    expect(row).toHaveTextContent('Leitura falhou')
    await user.click(row)
    expect(screen.getByText('Não foi possível ler o texto deste documento.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar ler de novo' }))
    await waitFor(() => expect(calls.find((c) => c.path === '/building/documents/d1/answers')?.body).toEqual({ use: true }))
  })

  it('a file with nothing written is told as such, not as a failure to try again', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/documents': [document({ useInAnswers: true, reading: 'NoText' })] })
    const user = userEvent.setup()
    renderAt('/documents')

    const row = await screen.findByRole('button', { name: /^Convenção do condomínio/ })
    expect(row).toHaveTextContent('Sem texto')
    expect(row).not.toHaveTextContent('Assistente lendo')
    await user.click(row)
    expect(screen.getByText('Não há texto neste arquivo para a assistente usar. Os moradores continuam vendo o documento.')).toBeInTheDocument()
    expect(screen.queryByText('Não foi possível ler o texto deste documento.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tentar ler de novo' })).not.toBeInTheDocument()
  })

  it('the team removes a document only after confirming', async () => {
    signIn()
    const calls = fakeApi({ 'GET /me': me('Staff'), 'GET /building/documents': [document()], 'PUT /building/documents/d1/remove': () => ({ status: 204 }) })
    const user = userEvent.setup()
    renderAt('/documents')

    await user.click(await screen.findByRole('button', { name: /^Convenção do condomínio/ }))
    await user.click(screen.getByRole('button', { name: 'Remover Convenção do condomínio' }))
    expect(screen.getByText('Os moradores deixam de ver este documento.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Remover documento' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/building/documents/d1/remove')).toBe(true))
  })
})
