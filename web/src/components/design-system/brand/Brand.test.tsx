import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteTheme } from '../../../theme/SiteTheme'
import { Brand } from './Brand'

describe('Brand', () => {
  it('names the company and the service in one link to the main page', () => {
    render(<SiteTheme><Brand /></SiteTheme>)
    expect(screen.getByRole('link', { name: 'Pampa Devs Gestão Inteligente' })).toHaveAttribute('href', '/')
  })

  it('shows the product of the page beside the name, outside the link', () => {
    render(<SiteTheme><Brand on="rail" product="Para Síndico" /></SiteTheme>)
    expect(screen.getByRole('link')).not.toHaveTextContent('Para Síndico')
    expect(screen.getByText('Para Síndico')).toBeInTheDocument()
  })
})
