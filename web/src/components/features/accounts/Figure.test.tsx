import { render, screen } from '@testing-library/react'
import { createTheme } from '@mui/material/styles'
import { describe, expect, it } from 'vitest'
import { Figure } from './Figure'

/** A colour of the theme as the browser reports it. */
const hex = (color: string) => { const n = Number.parseInt(color.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }

describe('Figure', () => {
  const theme = createTheme()
  const shown = (value: string) => getComputedStyle(screen.getByText(value)).color

  it('paints a number below zero red, one that asks for attention yellow, and any other in the colour of the text', () => {
    render(
      <dl>
        <Figure label="Balance" value="-R$ 100" negative warn />
        <Figure label="To check" value="2" warn note={<a href="/summary">Open the summary</a>} />
        <Figure label="Income" value="R$ 500" />
      </dl>,
    )

    expect(shown('-R$ 100')).toBe(hex(theme.palette.error.main))
    expect(shown('2')).toBe(hex(theme.palette.warning.dark))
    expect(shown('R$ 500')).not.toBe(hex(theme.palette.warning.dark))
    expect(shown('R$ 500')).not.toBe(hex(theme.palette.error.main))
    expect(screen.getByRole('link', { name: 'Open the summary' }).closest('dd')).not.toBeNull()
  })
})
