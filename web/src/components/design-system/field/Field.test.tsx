import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Field } from './Field'

describe('Field', () => {
  it('labels the field inside and shows the hint until there is an error', () => {
    const { rerender } = render(<Field label="Nome" htmlFor="name" hint="Como está na porta."><input id="name" /></Field>)
    expect(screen.getByLabelText('Nome')).toBeInTheDocument()
    expect(screen.getByText('Como está na porta.')).toBeInTheDocument()

    rerender(<Field label="Nome" htmlFor="name" hint="Como está na porta." error="Informe o nome."><input id="name" /></Field>)
    expect(screen.queryByText('Como está na porta.')).not.toBeInTheDocument()
    expect(screen.getByText('Informe o nome.')).toHaveAttribute('id', 'name-error')
  })

  it('puts the action on the line of the label', () => {
    render(<Field label="Senha" htmlFor="password" action={<button type="button">Esqueci a senha</button>}><input id="password" /></Field>)

    const action = screen.getByRole('button', { name: 'Esqueci a senha' })
    expect(action.parentElement).toContainElement(screen.getByText('Senha'))
    expect(screen.getByLabelText('Senha')).toHaveAttribute('id', 'password')
  })
})
