import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ProviderButton } from './ProviderButton'

describe('ProviderButton', () => {
  it.each([
    { provider: 'apple', name: 'Entrar com Apple' },
    { provider: 'facebook', name: 'Entrar com Facebook' },
  ] as const)('says how it signs in with $provider and calls back when pressed', async ({ provider, name }) => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<ProviderButton provider={provider} onClick={onClick} />)

    const button = screen.getByRole('button', { name })
    expect(button).toHaveAttribute('type', 'button')
    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does nothing while it is off', () => {
    const onClick = vi.fn()
    render(<ProviderButton provider="apple" onClick={onClick} disabled />)

    const button = screen.getByRole('button', { name: 'Entrar com Apple' })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})
