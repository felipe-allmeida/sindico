import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SiteTheme } from '../../../theme/SiteTheme'
import { ProviderButton } from './ProviderButton'

/** Draws the Apple button in the theme of the site, with the scheme kept on the device. */
function appleIn(scheme: 'light' | 'dark') {
  localStorage.setItem('theme', scheme)
  render(<SiteTheme><ProviderButton provider="apple" onClick={() => {}} /></SiteTheme>)
  return getComputedStyle(screen.getByRole('button', { name: 'Entrar com Apple' }))
}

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

  it('is white with a black outline and black text in the light scheme, so it is not a second filled action', () => {
    const style = appleIn('light')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(style.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(style.color).toBe('rgb(0, 0, 0)')
    expect(style.borderTopColor).toBe('rgb(0, 0, 0)')
    expect(style.borderTopStyle).toBe('solid')
  })

  it('is white with black text in the dark scheme, as Apple asks on a dark background', () => {
    const style = appleIn('dark')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(style.backgroundColor).toBe('rgb(255, 255, 255)')
    expect(style.color).toBe('rgb(0, 0, 0)')
    expect(style.borderTopColor).toBe('rgb(255, 255, 255)')
  })
})
