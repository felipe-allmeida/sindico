import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readTheme, setTheme, themes, useTheme } from '../theme'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

describe('the theme picked', () => {
  it('is the one of the device until a person picks one', () => {
    expect(readTheme()).toBe('system')
    expect(themes).toEqual(['system', 'light', 'dark'])
  })

  it('stays on the device and marks the page at once', () => {
    setTheme('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(readTheme()).toBe('dark')

    setTheme('light')
    expect(readTheme()).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('going back to the device forgets the choice and unmarks the page', () => {
    setTheme('dark')
    setTheme('system')
    expect(localStorage.getItem('theme')).toBeNull()
    expect(document.documentElement).not.toHaveAttribute('data-theme')
    expect(readTheme()).toBe('system')
  })

  it('ignores a value it does not know', () => {
    localStorage.setItem('theme', 'blue')
    expect(readTheme()).toBe('system')
  })

  it('still works for the page when the storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readTheme()).toBe('system')
    setTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('tells the screen when it changes', () => {
    const { result } = renderHook(() => useTheme())
    expect(result.current).toBe('system')
    act(() => setTheme('dark'))
    expect(result.current).toBe('dark')
    act(() => setTheme('system'))
    expect(result.current).toBe('system')
  })
})
