import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { PasswordInput } from './PasswordInput'

describe('PasswordInput', () => {
  it('hides the password and shows it, and hides it again, from the button beside it', async () => {
    const user = userEvent.setup()
    render(<PasswordInput aria-label="Senha" autoComplete="current-password" />)
    const input = screen.getByLabelText('Senha')

    expect(input).toHaveAttribute('type', 'password')
    expect(input).toHaveAttribute('autocomplete', 'current-password')
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(input).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(input).toHaveAttribute('type', 'password')
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toBeInTheDocument()
  })

  it('keeps the spaces typed at the start and at the end: a password is never trimmed', async () => {
    const user = userEvent.setup()
    render(<PasswordInput aria-label="Senha" />)
    const input = screen.getByLabelText('Senha')

    await user.type(input, '  abc  ')
    expect(input).toHaveValue('  abc  ')
  })

  it('hands its ref to the input itself, as a form library registers it', () => {
    const ref = createRef<HTMLInputElement>()
    render(<PasswordInput aria-label="Senha" name="password" ref={ref} />)
    expect(ref.current).toBe(screen.getByLabelText('Senha'))
    expect(ref.current).toHaveAttribute('name', 'password')
  })

  it('turns red with aria-invalid, and the button is off with the field', () => {
    render(<PasswordInput aria-label="Senha" aria-invalid disabled />)
    expect(screen.getByLabelText('Senha')).toBeDisabled()
    expect(screen.getByLabelText('Senha').closest('.MuiOutlinedInput-root')).toHaveClass('Mui-error')
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toBeDisabled()
  })
})
