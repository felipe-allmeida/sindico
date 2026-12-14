import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { fakeApi, me, renderAt, signIn } from '../../test/server'

/** The screens and the components outside the design system, without tests, stories or the reference screen itself. */
function screens(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return /design-system$|test$/.test(name) ? [] : screens(path)
    return /\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name) && name !== 'DesignPage.tsx' ? [path] : []
  })
}

describe('reference of the components', () => {
  it('shows by name every piece of the design system the screens use, so none is left without its use written down', async () => {
    signIn()
    fakeApi({ 'GET /me': me('Staff') })
    renderAt('/design')
    const page = (await screen.findByRole('heading', { name: 'Componentes' }, { timeout: 5000 })).closest('main') ?? document.body

    const designSystem = resolve('src/components/design-system')
    const components = new Set(screens('src').flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(/import \{([^}]*)\} from '(\.[^']+)'/g)]
        .filter((match) => /^[\w-]+[\\/]\w+$/.test(relative(designSystem, resolve(dirname(path), match[2]!))))
        .flatMap((match) => match[1]!.split(',').map((name) => name.trim()).filter((name) => /^([A-Z]\w+|use[A-Z]\w+)$/.test(name)))))
    expect(components.size).toBeGreaterThan(20)
    expect([...components].filter((name) => !page.textContent!.includes(name))).toEqual([])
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
