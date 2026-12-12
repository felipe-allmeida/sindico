import { readFileSync, readdirSync } from 'node:fs'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

describe('reference of the components', () => {
  it('shows every shared component by name, so none is left without its use written down', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff') })
    renderAt('/design')
    const page = (await screen.findByRole('heading', { name: 'Componentes' }, { timeout: 5000 })).closest('main') ?? document.body

    const source = ['base', 'composed'].flatMap((folder) => readdirSync(`src/components/${folder}`).filter((name) => name.endsWith('.tsx'))
      .map((name) => readFileSync(`src/components/${folder}/${name}`, 'utf8'))).join('\n')
    const components = [...source.matchAll(/^export function ([A-Z]\w+|use[A-Z]\w+)/gm)].map((m) => m[1]!)
    expect(components.length).toBeGreaterThan(20)
    expect(components.filter((name) => !page.textContent!.includes(name))).toEqual([])
  })

  it('the samples work: a confirmation asks in place and the notice comes beside the button', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff') })
    const user = userEvent.setup()
    renderAt('/design')

    await user.click((await screen.findAllByRole('button', { name: 'Remover' }))[1]!)
    expect(screen.getByText('Os moradores deixam de ver este documento.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sim, remover' }))
    expect(screen.getByText('Removido')).toHaveAttribute('role', 'status')
  })

  it('a resident does not see it', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Resident') })
    renderAt('/design')
    expect(await screen.findByText('Você não tem permissão para isso.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Componentes' })).not.toBeInTheDocument()
  })
})
