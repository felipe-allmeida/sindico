import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { deadlines } from '../../test/deadlines'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('the old address of the deadlines', () => {
  it('opens the deadlines tab of Commitments', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident'), 'GET /building/obligations': deadlines([]) })
    renderAt('/obligations')

    expect(await screen.findByRole('tab', { name: /^Prazos/ })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByText('Nenhuma obrigação cadastrada ainda.')).toBeInTheDocument()
  })
})
