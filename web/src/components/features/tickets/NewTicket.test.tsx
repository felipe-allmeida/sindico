import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { choose } from '../../../test/server'
import { NewTicket } from './NewTicket'

describe('NewTicket', () => {
  it('sends the subject, the category and what happened', async () => {
    const send = vi.fn(async () => {})
    const user = userEvent.setup()
    render(<NewTicket onSubmit={send} onClose={() => {}} pending={false} />)

    await user.type(screen.getByLabelText('Assunto'), 'Portão travando')
    await choose(user, 'Categoria', 'Áreas comuns')
    await user.type(screen.getByLabelText('O que aconteceu'), 'Não abre com o controle.')
    await user.click(screen.getByRole('button', { name: 'Enviar chamado' }))

    expect(send).toHaveBeenCalledWith({ subject: 'Portão travando', category: 'CommonAreas', body: 'Não abre com o controle.' }, expect.anything())
  })

  it('sends nothing until the subject and the message are written', async () => {
    const send = vi.fn(async () => {})
    const user = userEvent.setup()
    render(<NewTicket onSubmit={send} onClose={() => {}} pending={false} />)

    await user.click(screen.getByRole('button', { name: 'Enviar chamado' }))

    expect(await screen.findByText('Informe o assunto.')).toBeInTheDocument()
    expect(screen.getByLabelText('Assunto')).toHaveAttribute('aria-invalid', 'true')
    expect(send).not.toHaveBeenCalled()
  })

  it('shows why the API refused the request, and closes on cancel', async () => {
    const close = vi.fn()
    render(<NewTicket onSubmit={async () => {}} onClose={close} pending={false} error="O prédio não aceita chamados agora." />)

    expect(screen.getByText('O prédio não aceita chamados agora.')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(close).toHaveBeenCalledTimes(1)
  })
})
