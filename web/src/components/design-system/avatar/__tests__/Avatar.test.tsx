import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Avatar } from '../Avatar'

describe('Avatar', () => {
  it('gives an initials avatar the full accessible name', () => {
    render(<Avatar alt="Maria Lima">ML</Avatar>)
    expect(screen.getByRole('img', { name: 'Maria Lima' })).toHaveTextContent('ML')
  })

  it('maintains one accessible name when a photo fails and initials take its place', () => {
    const imageLoader = document.createElement('img')
    vi.spyOn(globalThis, 'Image').mockImplementation(function Image() { return imageLoader })
    render(<Avatar alt="Maria Lima" src="/avatar.jpg">ML</Avatar>)

    const avatar = screen.getByRole('img', { name: 'Maria Lima' })
    const photo = within(avatar).getByAltText('Maria Lima')
    expect(photo).toHaveAttribute('src', '/avatar.jpg')
    expect(photo).toHaveAttribute('aria-hidden', 'true')

    fireEvent.error(imageLoader)
    expect(screen.getByRole('img', { name: 'Maria Lima' })).toBe(avatar)
    expect(avatar).toHaveTextContent('ML')
    expect(photo).not.toBeInTheDocument()
  })
})
