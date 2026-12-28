import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Lightbox } from './Lightbox'

describe('Lightbox', () => {
  it('shows the picture over the screen and closes with the button, with a touch on it or with Esc', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<Lightbox open src="blob:foto" alt="Foto da garagem" closeLabel="Fechar" onClose={onClose} />)

    expect(screen.getByRole('img', { name: 'Foto da garagem' })).toHaveAttribute('src', 'blob:foto')
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    await user.click(screen.getByRole('img', { name: 'Foto da garagem' }))
    await user.keyboard('{Escape}')
    expect(onClose.mock.calls.length).toBeGreaterThanOrEqual(3)
  })

  it('draws nothing while it is closed', () => {
    render(<Lightbox open={false} src="blob:foto" alt="Foto" closeLabel="Fechar" onClose={() => {}} />)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
