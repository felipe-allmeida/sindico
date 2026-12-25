import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { RosterLine } from '../../api/types'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

const sheet = () => new File(['unidade;nome'], 'predio.csv', { type: 'text/csv' })

const line = (overrides: Partial<RosterLine> = {}): RosterLine => ({
  part: '', block: '', number: '101', name: 'Marina Dias', kind: 'Owner', email: 'marina@predio.exemplo.test', phone: '', note: '', unverified: false,
  unitExists: false, person: 'New', linkExists: false, problems: [], blocked: false, ...overrides,
})

const entry = ({ part, block, number, name, kind, email, phone, note, unverified }: RosterLine) => ({ part, block, number, name, kind, email, phone, note, unverified })

const marina = line()
const operator = line({ number: '102', name: 'Temporada Sul', kind: 'Operator', email: 'reservas@temporadasul.exemplo.test', phone: '51 99999-0000', problems: ['InvalidPhone'] })
const broken = line({ number: '103', name: 'Caio Lima', email: 'caio arroba predio', person: 'None', problems: ['InvalidEmail'], blocked: true })
const empty = line({ number: '104', name: '', kind: '', email: '', person: 'None', unitExists: true })

describe('import of units and people', () => {
  it('is offered on the units screen only to who may import', async () => {
    const nothing = { blockWord: 'Block', parts: [], counts: { all: 0, empty: 0, missingPhone: 0 }, part: '', blocks: [], block: '', units: [] }
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /units/map': nothing })
    const first = renderAt('/units')
    expect(await screen.findByRole('link', { name: /Planilha/ })).toHaveAttribute('href', '/units/import')
    first.unmount()

    fakeApi({ 'GET /me': me('Counselor'), 'GET /units/map': nothing })
    renderAt('/units')
    expect(await screen.findByText('Nenhuma unidade cadastrada ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Planilha/ })).not.toBeInTheDocument()
  })

  it('a board member who opens the address sees no form', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Counselor') })
    renderAt('/units/import')

    expect(await screen.findByText('Só a equipe do síndico importa unidades e pessoas.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Planilha ou PDF')).not.toBeInTheDocument()
  })

  it('asks for the file and shows why a file could not be read', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'POST /units/import/read': () => ({ status: 400, body: { title: 'Não achei unidades neste arquivo.', error_code: 'units.import_nothing_found' } }),
    })
    const user = userEvent.setup()
    renderAt('/units/import')

    await user.click(await screen.findByRole('button', { name: 'Ler o arquivo' }))
    expect(await screen.findByText('Escolha o arquivo para importar.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST')).toBe(false)

    await user.upload(screen.getByLabelText('Planilha ou PDF'), sheet())
    expect(screen.queryByText('Escolha o arquivo para importar.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ler o arquivo' }))

    expect(await screen.findByText('Não achei unidades neste arquivo.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST')).toMatchObject({ path: '/units/import/read', body: { file: 'predio.csv' } })
    expect(screen.getByLabelText('Planilha ou PDF')).toBeInTheDocument()
  })

  it('shows what was understood and saves nothing while a line is wrong', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'POST /units/import/read': () => ({ body: { source: 'Table', lines: [marina, operator, broken, empty] } }),
      'POST /units/import/check': () => ({ body: { source: 'Table', lines: [marina, operator, { ...broken, email: 'caio@predio.exemplo.test', person: 'New', problems: [], blocked: false }, empty] } }),
      'POST /units/import': () => ({ body: { unitsCreated: 3, unitsExisting: 1, peopleAdded: 3, peopleKnown: 0, linksCreated: 3, linksExisting: 0, peopleLeftOut: 0 } }),
    })
    const user = userEvent.setup()
    renderAt('/units/import')

    await user.upload(await screen.findByLabelText('Planilha ou PDF'), sheet())
    await user.click(screen.getByRole('button', { name: 'Ler o arquivo' }))

    expect(await screen.findByText('O arquivo foi lido direto das colunas da planilha.')).toBeInTheDocument()
    expect(screen.getByText('4 unidades')).toBeInTheDocument()
    expect(screen.getByText('2 pessoas')).toBeInTheDocument()
    expect(screen.getByText('1 linha para corrigir')).toBeInTheDocument()
    expect(screen.getByText('1 linha para conferir')).toBeInTheDocument()
    expect(screen.getByText('Temporada Sul')).toBeInTheDocument()
    expect(screen.getByText('· Operador de temporada')).toBeInTheDocument()
    expect(screen.getByText('O celular não foi entendido e não será gravado.')).toBeInTheDocument()
    expect(screen.getByText('Isto não é um e-mail. Deixe um endereço só.')).toBeInTheDocument()
    expect(screen.getByText('Ninguém vinculado')).toBeInTheDocument()
    expect(screen.getByText('Já cadastrada')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gravar 4 linhas' })).toBeDisabled()
    expect(screen.getByText('Corrija ou tire as linhas em vermelho antes de gravar.')).toBeInTheDocument()

    // Only the lines with something to look at.
    await user.click(screen.getByLabelText('Para conferir (2)'))
    expect(screen.queryByText('Marina Dias')).not.toBeInTheDocument()
    expect(screen.getByText('Caio Lima')).toBeInTheDocument()
    await user.click(screen.getByLabelText('Todas (4)'))

    await user.click(screen.getByRole('button', { name: 'Corrigir a linha de 103, Caio Lima' }))
    const email = screen.getByLabelText('E-mail')
    await user.clear(email)
    await user.type(email, ' caio@predio.exemplo.test ')
    await user.click(screen.getByRole('button', { name: 'Conferir de novo' }))

    await waitFor(() => expect(screen.queryByText('Isto não é um e-mail. Deixe um endereço só.')).not.toBeInTheDocument())
    expect(calls.find((c) => c.path === '/units/import/check')?.body).toEqual({
      lines: [entry(marina), entry(operator), { ...entry(broken), email: 'caio@predio.exemplo.test' }, entry(empty)],
    })
    expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gravar 4 linhas' }))
    expect(await screen.findByRole('status')).toHaveTextContent('3 unidades criadas. 1 já existia.')
    expect(screen.getByRole('status')).toHaveTextContent('3 pessoas cadastradas.')
    expect(screen.getByRole('heading', { name: 'Lista gravada' })).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/units/import')?.body).toMatchObject({ lines: [{ number: '101' }, { number: '102' }, { number: '103', email: 'caio@predio.exemplo.test' }, { number: '104' }] })
    expect(screen.getByRole('link', { name: 'Ver as unidades' })).toHaveAttribute('href', '/units')

    await user.click(screen.getByRole('button', { name: 'Importar outro arquivo' }))
    expect(await screen.findByLabelText('Planilha ou PDF')).toBeInTheDocument()
  })

  it('a condo the building does not have yet is created only after the team says so', async () => {
    signIn()
    const shop = line({ part: 'COMERCIAL', number: '1', name: 'Caio Lima', email: 'caio@predio.exemplo.test' })
    const calls = fakeApi({
      'GET /me': me('Manager'),
      'POST /units/import/read': () => ({ body: { source: 'Table', lines: [shop], newParts: ['COMERCIAL'] } }),
      'POST /units/import': () => ({ body: { unitsCreated: 1, unitsExisting: 0, peopleAdded: 1, peopleKnown: 0, linksCreated: 1, linksExisting: 0, peopleLeftOut: 0 } }),
    })
    const user = userEvent.setup()
    renderAt('/units/import')

    await user.upload(await screen.findByLabelText('Planilha ou PDF'), sheet())
    await user.click(screen.getByRole('button', { name: 'Ler o arquivo' }))

    expect(await screen.findByText('Este arquivo cita condomínios que o prédio ainda não tem: Comercial. Confira os nomes antes de criar.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gravar 1 linha' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Criar estes condomínios' }))
    await user.click(screen.getByRole('button', { name: 'Gravar 1 linha' }))

    expect(await screen.findByRole('heading', { name: 'Lista gravada' })).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/units/import')?.body).toMatchObject({ createParts: true, lines: [{ part: 'COMERCIAL', number: '1' }] })
  })

  it('removes a line from the list, warns about the automatic reading and says when nothing is new', async () => {
    signIn()
    const doubt = line({ number: '201', note: 'dois nomes na mesma linha', unverified: true, problems: ['Unsure', 'Unverified'] })
    const calls = fakeApi({
      'GET /me': me('Staff'),
      'POST /units/import/read': () => ({ body: { source: 'Model', lines: [doubt, broken] } }),
      'POST /units/import/check': () => ({ body: { source: 'Model', lines: [doubt] } }),
      'POST /units/import': () => ({ body: { unitsCreated: 0, unitsExisting: 1, peopleAdded: 0, peopleKnown: 1, linksCreated: 0, linksExisting: 1, peopleLeftOut: 2 } }),
    })
    const user = userEvent.setup()
    renderAt('/units/import')

    await user.upload(await screen.findByLabelText('Planilha ou PDF'), new File(['%PDF-1.7'], 'lista.pdf', { type: 'application/pdf' }))
    await user.click(screen.getByRole('button', { name: 'Ler o arquivo' }))

    expect(await screen.findByText('O arquivo foi lido pela leitura automática, que pode errar. Compare as linhas com o original.')).toBeInTheDocument()
    expect(screen.getByText('A leitura automática ficou em dúvida: dois nomes na mesma linha')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tirar a linha de 103, Caio Lima da lista' }))
    await waitFor(() => expect(screen.queryByText('Caio Lima')).not.toBeInTheDocument())
    expect(calls.find((c) => c.path === '/units/import/check')?.body).toEqual({ lines: [entry(doubt)] })

    await user.click(screen.getByRole('button', { name: 'Gravar 1 linha' }))
    expect(await screen.findByRole('heading', { name: 'Nada de novo nesta lista' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('2 pessoas ficaram de fora por falta de e-mail.')
  })

  it('keeps the list when the check or the save fails, and discards it only after a yes', async () => {
    signIn()
    fakeApi({
      'GET /me': me('Manager'),
      'POST /units/import/read': () => ({ body: { source: 'Table', lines: [marina] } }),
      'POST /units/import': () => ({ status: 409, body: { title: 'A lista ainda tem linhas para corrigir.', error_code: 'units.import_has_problems' } }),
    })
    const user = userEvent.setup()
    renderAt('/units/import')

    await user.upload(await screen.findByLabelText('Planilha ou PDF'), sheet())
    await user.click(screen.getByRole('button', { name: 'Ler o arquivo' }))
    expect(await screen.findByText('Sem dúvidas')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gravar 1 linha' }))
    expect(await screen.findByText('A lista ainda tem linhas para corrigir.')).toBeInTheDocument()
    expect(screen.getByText('Marina Dias')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Escolher outro arquivo' }))
    expect(screen.getByText('As correções feitas aqui se perdem.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sim, descartar' }))
    expect(await screen.findByLabelText('Planilha ou PDF')).toBeInTheDocument()
    expect(screen.queryByText('Marina Dias')).not.toBeInTheDocument()
  })

  it('hands the template to fill in as a file', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Manager') })
    const made: Blob[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => { made.push(blob as Blob); return 'blob:template' })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clicked: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.download) })
    const user = userEvent.setup()
    renderAt('/units/import')

    await user.click(await screen.findByRole('button', { name: 'Baixar modelo' }))

    expect(clicked).toEqual(['modelo-unidades-e-pessoas.csv'])
    expect(await made[0]!.text()).toContain('Unidade;Bloco;Nome;Papel;E-mail;Celular')
    expect(screen.queryByText('Escolha o arquivo para importar.')).not.toBeInTheDocument()
  })
})
