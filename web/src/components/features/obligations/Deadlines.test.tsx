import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BuildingDocument } from '../../../api/types'
import { bare, building, deadline, deadlines, freezeToday, record, today } from '../../../test/deadlines'
import { fakeApi, me, renderAt, signIn } from '../../../test/server'

const real = window.matchMedia
const wideScreen = () => { window.matchMedia = (query: string) => ({ ...real(query), matches: query.includes('min-width') }) }
const pdf = () => new File(['%PDF-1.7'], 'laudo.pdf', { type: 'application/pdf' })
const stored: BuildingDocument = { id: 'd9', title: 'x', category: 'Reports', fileName: 'laudo.pdf', contentType: 'application/pdf', size: 10, uploadedAt: `${today}T15:00:00Z`, useInAnswers: false, reading: 'NotRead' }

beforeEach(freezeToday)
afterEach(() => { vi.useRealTimers(); window.matchMedia = real })

/** The marks of one line of the grid, month by month: what each says to a screen reader. */
function marks(table: HTMLElement, title: string): string[] {
  const row = within(table).getByRole('link', { name: title }).closest('tr')!
  return within(row).queryAllByRole('button').map((button) => button.getAttribute('aria-label')!.replace(`${title}, `, ''))
}

describe('the deadlines of the year, on a wide screen', () => {
  beforeEach(wideScreen)

  it('shows a line for each deadline, grouped by how often it repeats, with a mark for each time it is met', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments')

    const table = await screen.findByRole('table', { name: 'Prazos de 2026' })
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Prazo', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'])
    expect(within(table).getByRole('columnheader', { name: 'dez' })).toHaveAttribute('aria-current', 'date')
    expect(within(table).getAllByRole('rowheader').map((th) => th.textContent)).toEqual([
      'Mensais', 'Manutenção dos elevadores', 'Semestrais', 'Limpeza da caixa d’água', 'Anuais', 'Recarga dos extintores',
      'A cada 5 anos', 'Alvará dos bombeiros (APPCI)', 'Pontuais', 'Laudo da fachada',
    ])
    expect(marks(table, 'Manutenção dos elevadores')).toEqual([
      '28/09/2026: Feito, falta o laudo', '28/10/2026: Feito, com laudo', '28/11/2026: Feito, com laudo', '28/12/2026: Próximo a fazer',
    ])
    expect(marks(table, 'Limpeza da caixa d’água')).toEqual(['08/01/2026: Feito, falta o laudo', '08/07/2026: Feito, com laudo'])
    expect(marks(table, 'Recarga dos extintores')).toEqual(['17/12/2026: Vencido'])
    expect(marks(table, 'Laudo da fachada')).toEqual(['14/05/2026: Feito, com laudo'])
    expect(within(table).getByText('Próximo em 20/08/2027')).toBeInTheDocument()
    // A closed deadline with no record in the year and one still without a date stay out of the grid.
    expect(within(table).queryByText('Gerador')).not.toBeInTheDocument()
    expect(within(table).queryByText('Inspeção das mangueiras de incêndio')).not.toBeInTheDocument()

    expect(screen.getByText('4 de 6 registros com laudo')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Legenda' })).getAllByRole('listitem').map((li) => li.textContent))
      .toEqual(['Feito, com laudo', 'Feito, falta o laudo', '!Vencido', 'Próximo a fazer', 'Previsto'])
    expect(within(table).getByRole('link', { name: 'Recarga dos extintores' })).toHaveAttribute('href', '/commitments/deadlines/o2')
    expect(screen.queryByText('Vencem em breve')).not.toBeInTheDocument()
  })

  it('the arrows change the year, which shows the planned dates and stops two years ahead and at the oldest record', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Próximo ano' }))
    const next = await screen.findByRole('table', { name: 'Prazos de 2027' })
    expect(marks(next, 'Manutenção dos elevadores')).toHaveLength(12)
    expect(marks(next, 'Manutenção dos elevadores')[1]).toBe('28/02/2027: Previsto')
    expect(marks(next, 'Limpeza da caixa d’água')).toEqual(['08/01/2027: Próximo a fazer', '08/07/2027: Previsto'])
    expect(marks(next, 'Recarga dos extintores')).toEqual(['17/12/2027: Previsto'])
    expect(marks(next, 'Alvará dos bombeiros (APPCI)')).toEqual(['20/08/2027: Próximo a fazer'])
    expect(within(next).queryByText('Laudo da fachada')).not.toBeInTheDocument()
    expect(within(next).queryByRole('columnheader', { current: 'date' })).not.toBeInTheDocument()
    expect(screen.queryByText(/registros com laudo/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Próximo ano' }))
    expect(await screen.findByRole('table', { name: 'Prazos de 2028' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próximo ano' })).toBeDisabled()

    for (let year = 2027; year >= 2022; year -= 1) await user.click(screen.getByRole('button', { name: 'Ano anterior' }))
    const first = await screen.findByRole('table', { name: 'Prazos de 2022' })
    expect(marks(first, 'Alvará dos bombeiros (APPCI)')).toEqual(['20/08/2022: Feito, com laudo'])
    expect(screen.getByRole('button', { name: 'Ano anterior' })).toBeDisabled()
    expect(screen.getByText('1 de 1 registro com laudo')).toBeInTheDocument()
  })

  it('touching a mark opens the record right under the line: who did it, who recorded, the report by its name and the deadline', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    const user = userEvent.setup()
    renderAt('/commitments')

    const mark = await screen.findByRole('button', { name: 'Manutenção dos elevadores, 28/11/2026: Feito, com laudo' })
    expect(mark).toHaveAttribute('aria-expanded', 'false')
    await user.click(mark)
    expect(mark).toHaveAttribute('aria-expanded', 'true')

    const open = screen.getByRole('group', { name: /^Feito em 28 de novembro/ })
    expect(open.closest('tr')!.previousElementSibling).toBe(mark.closest('tr'))
    expect(within(open).getByRole('heading', { name: /^Feito em 28 de novembro/ })).toHaveTextContent('No prazo')
    const fact = (label: string) => within(open).getByText(label, { selector: 'dt' }).nextElementSibling!.textContent
    expect([fact('Vencia em'), fact('Empresa'), fact('Registrado por')]).toEqual(['28/11/2026', 'Elevadores Modelo', 'Paula Teixeira'])
    expect(within(open).getByText('laudo-2026-11.pdf')).toBeInTheDocument()
    expect(within(open).getByText('Também em Documentos')).toBeInTheDocument()
    expect(within(open).getByRole('button', { name: 'Abrir' })).toBeInTheDocument()
    expect([fact('Repetição'), fact('Próximo'), fact('Aviso por e-mail'), fact('Observação')])
      .toEqual(['Todo mês', '28/12/2026, em 5 dias', 'Em 25/12/2026', 'A empresa deixa o relatório da visita na portaria.'])
    expect(within(open).getByRole('link', { name: 'Ver histórico e corrigir ›' })).toHaveAttribute('href', '/commitments/deadlines/o1')
    expect(within(open).queryByRole('button', { name: 'Salvar laudo' })).not.toBeInTheDocument()

    await user.click(within(open).getByRole('button', { name: 'Data anterior deste prazo' }))
    const before = screen.getByRole('group', { name: /^Feito em 28 de outubro/ })
    await user.click(within(before).getByRole('button', { name: 'Data anterior deste prazo' }))
    const missing = screen.getByRole('group', { name: /^Feito em 28 de setembro/ })
    expect(within(missing).getByText('Falta o laudo')).toBeInTheDocument()
    expect(within(missing).getByText('Troca de cabo.')).toBeInTheDocument()
    expect(within(missing).getByRole('form', { name: 'Comprovante do registro de 28/09/2026' })).toBeInTheDocument()
    expect(within(missing).getByRole('button', { name: 'Salvar laudo' })).toBeInTheDocument()
    expect(within(missing).getByRole('button', { name: 'Data anterior deste prazo' })).toBeDisabled()

    await user.click(within(missing).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('group', { name: /^Feito em/ })).not.toBeInTheDocument()
  })

  it('the arrows of an open date walk into the next year, and a planned date says where it comes from', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Recarga dos extintores, 17/12/2026: Vencido' }))
    const due = screen.getByRole('group', { name: /^Venceu em 17 de dezembro/ })
    expect(within(due).getByRole('heading', { level: 3 })).toHaveTextContent('há 6 dias')
    expect(within(due).getByText('Última vez', { selector: 'dt' }).nextElementSibling).toHaveTextContent('17/12/2025')
    expect(within(due).getByText('Aviso por e-mail', { selector: 'dt' }).nextElementSibling).toHaveTextContent('Enviado em 17/11/2026')
    expect(within(due).getByText('Exigido por', { selector: 'dt' }).nextElementSibling).toHaveTextContent('ABNT NBR 12962')

    await user.click(within(due).getByRole('button', { name: 'Próxima data deste prazo' }))
    expect(await screen.findByRole('table', { name: 'Prazos de 2027' })).toBeInTheDocument()
    const planned = screen.getByRole('group', { name: 'Previsto para 17 de dezembro de 2027' })
    expect(within(planned).getByText('A data pode mudar: ela conta a partir do registro anterior, que vence em 17 de dezembro.')).toBeInTheDocument()
    expect(within(planned).queryByRole('form')).not.toBeInTheDocument()
  })

  it('the team records what was done from the date to do: the day, the company of the last time, the next due date and the report', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()),
      'POST /building/documents': () => ({ status: 201, body: stored }),
      'PUT /building/obligations/o1/completion': () => ({ body: deadline() }),
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Manutenção dos elevadores, 28/12/2026: Próximo a fazer' }))
    const form = screen.getByRole('form', { name: 'Registrar: Manutenção dos elevadores' })
    const days = within(form).getByRole('group', { name: 'Quando foi feito?' })
    expect(within(days).getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(form).queryByLabelText('Dia em que foi feito')).not.toBeInTheDocument()
    expect(within(form).getByLabelText('Empresa')).toHaveValue('Elevadores Modelo')
    expect(within(form).getByRole('status')).toHaveTextContent('Próximo vencimento: 23/01/2027')
    expect(within(form).getByRole('button', { name: 'Registrar sem laudo' })).toBeInTheDocument()

    await user.click(within(days).getByRole('button', { name: 'Ontem' }))
    expect(within(form).getByRole('status')).toHaveTextContent('Próximo vencimento: 22/01/2027')
    await user.click(within(days).getByRole('button', { name: 'Outro dia' }))
    const day = within(form).getByLabelText('Dia em que foi feito')
    expect(day).toHaveAttribute('max', today)
    await user.clear(day)
    await user.type(day, '2026-12-24')
    await user.click(within(form).getByRole('button', { name: 'Registrar sem laudo' }))
    expect(await within(form).findByText('Escolha um dia até hoje.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.clear(day)
    await user.type(day, '2026-12-20')
    expect(within(form).getByRole('status')).toHaveTextContent('Próximo vencimento: 20/01/2027')
    await user.clear(within(form).getByLabelText('Empresa'))
    await user.click(within(form).getByRole('button', { name: 'Registrar sem laudo' }))
    expect(await within(form).findByText('Informe quem fez o serviço.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.type(within(form).getByLabelText('Empresa'), 'Elevadores Sul')
    await user.type(within(form).getByLabelText('Observação (opcional)'), 'Sem ressalvas.')
    await user.upload(within(form).getByLabelText('Laudo (opcional)'), pdf())
    await user.click(within(form).getByRole('button', { name: 'Registrar com laudo' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: '2026-12-20', company: 'Elevadores Sul', note: 'Sem ressalvas.', documentId: 'd9' }))
    expect(calls.find((c) => c.path === '/building/documents')?.body).toEqual({ file: 'laudo.pdf' })
    await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument())
  })

  it('a record without the report is saved all the same, and a deadline done once says it will be closed', async () => {
    signIn()
    const once = deadline({ id: 'o7', title: 'Laudo de inspeção predial', recurrenceMonths: 0, dueDate: '2026-12-30' })
    const calls = fakeApi({
      'GET /me': me('Manager'), 'GET /building/obligations': deadlines([once]),
      'PUT /building/obligations/o7/completion': () => ({ body: { ...once, state: 'Closed' } }),
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Laudo de inspeção predial, 30/12/2026: Próximo a fazer' }))
    const form = screen.getByRole('form')
    expect(within(form).getByRole('status')).toHaveTextContent('Acontece uma vez só: ao salvar, vai para Encerrados.')
    await user.type(within(form).getByLabelText('Empresa'), 'Engenharia Modelo')
    await user.click(within(form).getByRole('button', { name: 'Registrar sem laudo' }))

    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: today, company: 'Engenharia Modelo', note: '', documentId: null }))
    expect(calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('a resident opens a date and reads it, with nothing to record and no name of who recorded', async () => {
    signIn()
    const items = building().map((o) => ({ ...o, completions: o.completions.map((c) => ({ ...c, recordedBy: null })) }))
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(items) })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Recarga dos extintores, 17/12/2026: Vencido' }))
    expect(screen.getByRole('group', { name: /^Venceu em 17 de dezembro/ })).toBeInTheDocument()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Registrar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Adicionar prazo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Informar datas' })).not.toBeInTheDocument()
    expect(screen.getByText('1 prazo ainda sem data. A equipe ainda vai informar quando cada um vence.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Manutenção dos elevadores, 28/11/2026: Feito, com laudo' }))
    expect(screen.queryByText('Registrado por')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abrir' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver histórico ›' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Manutenção dos elevadores, 28/09/2026: Feito, falta o laudo' }))
    expect(screen.getByText('O registro vale mesmo sem ele.')).toBeInTheDocument()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Salvar laudo' })).not.toBeInTheDocument()
  })

  it('the deadlines without a date stay out of the list, behind a band that shows only while one is missing', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments')

    expect(await screen.findByText('1 prazo ainda sem data')).toBeInTheDocument()
    expect(screen.getByText('Sem ela, o sistema não avisa do vencimento.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Informar datas' })).toHaveAttribute('href', '/commitments/deadlines/dates')
    expect(screen.getByRole('link', { name: 'Adicionar prazo' })).toHaveAttribute('href', '/commitments/deadlines/new')
    expect(screen.getByRole('link', { name: 'Catálogo de obrigações ›' })).toHaveAttribute('href', '/obligations/catalog')
    expect(screen.getByRole('tab', { name: 'Prazos (4 pedem atenção)' })).toHaveAttribute('aria-selected', 'true')

    const closed = screen.getByRole('list', { name: 'Encerrados' })
    expect(within(closed).getAllByRole('link').map((a) => [a.getAttribute('href'), a.textContent])).toEqual([
      ['/commitments/deadlines/o5', 'Laudo da fachadaFeito em 14/05/2026'], ['/commitments/deadlines/o6', 'GeradorCancelado: Gerador vendido.'],
    ])
  })

  it('no band when every deadline has its date, and the offer of the catalog while the building never used it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines([deadline()]) })
    renderAt('/commitments')

    const offer = (await screen.findByRole('heading', { name: 'Montar a agenda pelo catálogo' })).closest('section')!
    expect(within(offer).getByRole('link', { name: 'Abrir o catálogo' })).toHaveAttribute('href', '/obligations/catalog')
    expect(screen.queryByText(/ainda sem data/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Catálogo de obrigações ›' })).not.toBeInTheDocument()
  })

  it('says when there is nothing registered, and keeps the year asked in the address', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines([]) })
    const { unmount } = renderAt('/commitments')
    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    unmount()

    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments?year=2025')
    expect(await screen.findByRole('table', { name: 'Prazos de 2025' })).toBeInTheDocument()
    expect(screen.getByText('1 de 1 registro com laudo')).toBeInTheDocument()
  })

  it('a year outside the ones of the building opens this year', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    renderAt('/commitments?year=2031')
    expect(await screen.findByRole('table', { name: 'Prazos de 2026' })).toBeInTheDocument()
  })
})

describe('the deadlines month by month, on a phone', () => {
  const groups = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
  const rows = (name: string) => within(screen.getByRole('list', { name: new RegExp(`^${name}`) })).getAllByRole('button').map((b) => b.textContent)

  it('lists the month in one card: overdue, to do, the records missing the report and what was done', async () => {
    signIn()
    const items = [...building(), deadline({ id: 'o8', title: 'Limpeza da caixa de gordura', recurrenceMonths: 3, dueDate: '2027-03-10', state: 'Ok', completions: [bare('2026-12-10'), record('2026-09-10')] })]
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(items) })
    renderAt('/commitments')

    expect(await screen.findByText('dezembro de 2026')).toBeInTheDocument()
    expect(groups()).toEqual(['Atrasados 1', 'A fazer 1', 'Falta o laudo 2', 'Feitos 1'])
    expect(rows('Atrasados')).toEqual(['17dezRecarga dos extintoresTodo ano · venceu há 6 dias'])
    expect(rows('A fazer')).toEqual(['28dezManutenção dos elevadoresTodo mês · em 5 dias'])
    expect(rows('Falta o laudo')).toEqual(['8janLimpeza da caixa d’águaA cada 6 meses', '28setManutenção dos elevadoresTodo mês'])
    expect(rows('Feitos')).toEqual(['10dezLimpeza da caixa de gorduraA cada 3 meses · falta o laudo'])
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Voltar para este mês' })).not.toBeInTheDocument()
    expect(screen.queryByText('Inspeção das mangueiras de incêndio')).not.toBeInTheDocument()
  })

  it('the arrows change the month, which then shows only its own dates, and a link comes back', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines(building()) })
    const user = userEvent.setup()
    renderAt('/commitments')

    await user.click(await screen.findByRole('button', { name: 'Mês seguinte' }))
    expect(await screen.findByText('janeiro de 2027')).toBeInTheDocument()
    expect(groups()).toEqual(['A fazer 2'])
    expect(rows('A fazer')).toEqual(['8janLimpeza da caixa d’águaA cada 6 meses · em 16 dias', '28janManutenção dos elevadoresTodo mês · previsto'])

    await user.click(screen.getByRole('button', { name: 'Voltar para este mês' }))
    expect(await screen.findByText('dezembro de 2026')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(await screen.findByText('novembro de 2026')).toBeInTheDocument()
    expect(groups()).toEqual(['Feitos 1'])
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await user.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(await screen.findByText('Nenhum prazo neste mês.')).toBeInTheDocument()
  })

  it('touching a line opens the date right there, and nothing is recorded by the touch alone', async () => {
    signIn()
    const calls = fakeApi({
      'GET /me': me('Staff'), 'GET /building/obligations': deadlines(building()),
      'PUT /building/obligations/o2/completion': () => ({ body: deadline() }),
    })
    const user = userEvent.setup()
    renderAt('/commitments')

    const line = await screen.findByRole('button', { name: /Recarga dos extintores/ })
    expect(line).toHaveAttribute('aria-expanded', 'false')
    await user.click(line)
    expect(line).toHaveAttribute('aria-expanded', 'true')
    expect(calls.some((c) => c.method !== 'GET')).toBe(false)

    const form = screen.getByRole('form', { name: 'Registrar: Recarga dos extintores' })
    // On a phone the day is the date picker, already on today; no arrows between dates and no button to close.
    expect(within(form).getByLabelText('Quando foi feito?')).toHaveValue(today)
    expect(within(form).queryByRole('button', { name: 'Hoje' })).not.toBeInTheDocument()
    expect(within(form).getByLabelText('Empresa')).toHaveValue('Extintores Modelo')
    expect(within(form).getByRole('status')).toHaveTextContent('Próximo vencimento: 23/12/2027')
    expect(screen.queryByRole('button', { name: 'Data anterior deste prazo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fechar' })).not.toBeInTheDocument()

    await user.click(within(form).getByRole('button', { name: 'Registrar sem laudo' }))
    await waitFor(() => expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ doneOn: today, company: 'Extintores Modelo', note: '', documentId: null }))
  })

  it('the band of the deadlines without a date is one link, and the round plus adds a deadline', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff'), 'GET /building/obligations': deadlines([...building(), deadline({ id: 'p2', title: 'Análise da água', dueDate: null, state: 'Pending' })]) })
    renderAt('/commitments')

    const band = await screen.findByRole('link', { name: /Informar as datas de 2 prazos/ })
    expect(band).toHaveAttribute('href', '/commitments/deadlines/dates')
    expect(band).toHaveTextContent('Sem data, você não recebe aviso.')
    expect(screen.queryByText('2 prazos ainda sem data')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Adicionar prazo' })).toHaveAttribute('href', '/commitments/deadlines/new')
  })
})
