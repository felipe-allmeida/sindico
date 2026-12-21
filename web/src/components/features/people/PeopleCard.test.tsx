import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { Member } from '../../../api/types'
import { PeopleCard } from './PeopleCard'

/** The rules of the styles written for an element, which the test browser does not work out by itself. */
function rulesOf(element: Element): string {
  const css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('')
  const classes = [...element.classList].filter((name) => name.startsWith('css-'))
  return classes.flatMap((name) => [...css.matchAll(new RegExp(`\\.${name}([^{]*\\{[^}]*)\\}`, 'g'))].map(([, rule]) => rule)).join(';')
}

describe('PeopleCard', () => {
  const members: Member[] = [
    { userId: 'u1', name: 'Paula Souza', email: 'paula@predio.test', role: 'Manager', phone: null },
    { userId: 'u2', name: 'Marina Dias', email: 'marina@predio.test', role: 'Resident', phone: '5551999990000' },
  ]
  const show = (wide: boolean) => render(
    <QueryClientProvider client={new QueryClient()}>
      <PeopleCard members={members} canManage unitsOf={new Map()} wide={wide} meId="u0" onEdit={() => {}} />
    </QueryClientProvider>,
  )
  const arrow = (name: RegExp) => screen.getByRole('button', { name }).querySelector('svg')!.parentElement!

  it('turns the arrow of the person opened, and the line and what opens under it read as one', async () => {
    const user = userEvent.setup()
    show(true)
    const table = screen.getByRole('table', { name: 'Pessoas' })
    await user.click(screen.getByRole('button', { name: /^Marina/ }))

    expect(rulesOf(arrow(/^Marina/))).toContain('transform:rotate(90deg)')
    expect(rulesOf(arrow(/^Paula/))).toContain('transform:none')
    const rows = within(table).getAllByRole('row')
    expect(rulesOf(rows[2]!)).toContain('>*{border-bottom:0')
    expect(rulesOf(rows[1]!)).not.toContain('border-bottom:0')
    expect(rulesOf(screen.getByRole('region', { name: 'Marina Dias' }))).toContain('background-color:background.raised')
    // On a wide screen the arrow sits beside the name; on a phone the line takes the whole width.
    expect(rulesOf(screen.getByRole('button', { name: /^Marina/ }))).toContain('width:auto')
  })

  it('on a phone the line takes the whole width, and opening a person adds nothing to the others', async () => {
    const user = userEvent.setup()
    show(false)
    expect(rulesOf(screen.getByRole('button', { name: /^Marina/ }))).toContain('width:100%')
    await user.click(screen.getByRole('button', { name: /^Marina/ }))
    const items = within(screen.getByRole('list', { name: 'Pessoas' })).getAllByRole('listitem')
    expect(items[0]!.children).toHaveLength(1)
    expect(items[1]!.children).toHaveLength(2)
  })
})
