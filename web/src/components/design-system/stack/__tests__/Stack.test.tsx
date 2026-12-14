import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Stack } from '../Stack'

describe('Stack', () => {
  it('groups content in the requested semantic container', () => {
    const { container } = render(<Stack component="dl"><dt>Open requests</dt><dd>4</dd></Stack>)
    expect(container.firstElementChild?.tagName).toBe('DL')
    expect(screen.getByText('Open requests')).toBeVisible()
    expect(screen.getByText('4')).toBeVisible()
  })
})
