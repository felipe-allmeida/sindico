import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactElement } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { FilterMenu, FilterTags } from './FilterMenu'

const wide = window.matchMedia
const onPhone = () => { window.matchMedia = (query: string) => ({ ...wide(query), matches: true }) }
afterEach(() => { window.matchMedia = wide })

function Sample(): ReactElement {
  const [urgent, setUrgent] = useState(false)
  const [kinds, setKinds] = useState<string[]>([])
  const [since, setSince] = useState<string[]>([])
  const [order, setOrder] = useState(['newest'])
  const clear = () => { setUrgent(false); setKinds([]); setSince([]) }
  return (
    <>
      <FilterMenu label="Filters" active={Number(urgent) + kinds.length + since.length} clearLabel="Clear filters" onClear={clear} items={[
        { kind: 'toggle', id: 'urgent', label: 'Urgent', checked: urgent, onChange: setUrgent },
        { kind: 'choice', id: 'kind', label: 'Category', multiple: true, value: kinds, onChange: setKinds, options: [{ value: 'a', label: 'Maintenance' }, { value: 'b', label: 'Documents' }] },
        { kind: 'choice', id: 'since', label: 'Opened in', value: since, onChange: setSince, options: [{ value: '30', label: '30 days' }, { value: '90', label: '3 months' }] },
        { kind: 'choice', id: 'order', label: 'Order', required: true, separated: true, value: order, onChange: setOrder, options: [{ value: 'newest', label: 'Newest' }, { value: 'oldest', label: 'Oldest' }] },
      ]} />
      <output>{JSON.stringify({ urgent, kinds, since, order })}</output>
    </>
  )
}

const state = () => JSON.parse(screen.getByRole('status', { hidden: true }).textContent!) as { urgent: boolean; kinds: string[]; since: string[]; order: string[] }

describe('FilterMenu', () => {
  it('opens a menu from the button, marks a filter right there and stays open, with the count on the button', async () => {
    const user = userEvent.setup()
    render(<Sample />)

    const button = screen.getByRole('button', { name: 'Filters' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveAttribute('aria-haspopup', 'menu')
    await user.click(button)
    const menu = screen.getByRole('menu', { name: 'Filters' })
    expect(within(menu).getByRole('menuitem', { name: 'Clear filters' })).toHaveAttribute('aria-disabled', 'true')
    await user.click(within(menu).getByRole('menuitemcheckbox', { name: 'Urgent' }))

    expect(state().urgent).toBe(true)
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Urgent' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('button', { name: /Filters/, hidden: true })).toHaveTextContent('1')
    await user.click(within(menu).getByRole('menuitem', { name: 'Clear filters' }))
    expect(state().urgent).toBe(false)
    expect(screen.getByRole('menu', { name: 'Filters' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  })

  it('opens the choices beside the menu on a click: several of a category, one of a time, which a second click takes away', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.click(screen.getByRole('button', { name: 'Filters' }))

    await user.click(screen.getByRole('menuitem', { name: 'Category' }))
    expect(screen.getByRole('menuitem', { name: 'Category' })).toHaveAttribute('aria-expanded', 'true')
    const kinds = screen.getByRole('menu', { name: 'Category' })
    await user.click(within(kinds).getByRole('menuitemcheckbox', { name: 'Maintenance' }))
    await user.click(within(kinds).getByRole('menuitemcheckbox', { name: 'Documents' }))
    expect(state().kinds).toEqual(['a', 'b'])
    await user.click(within(kinds).getByRole('menuitemcheckbox', { name: 'Maintenance' }))
    expect(state().kinds).toEqual(['b'])

    await user.hover(screen.getByRole('menuitem', { name: 'Opened in', hidden: true }))
    const since = await screen.findByRole('menu', { name: 'Opened in' })
    expect(screen.queryByRole('menu', { name: 'Category' })).not.toBeInTheDocument()
    await user.click(within(since).getByRole('menuitemradio', { name: '30 days' }))
    await user.click(within(since).getByRole('menuitemradio', { name: '3 months' }))
    expect(state().since).toEqual(['90'])
    await user.click(within(since).getByRole('menuitemradio', { name: '3 months' }))
    expect(state().since).toEqual([])
  })

  it('an order always keeps one choice, and the keyboard opens the choices and comes back from them', async () => {
    const user = userEvent.setup()
    render(<Sample />)
    await user.click(screen.getByRole('button', { name: 'Filters' }))

    screen.getByRole('menuitem', { name: 'Order' }).focus()
    await user.keyboard('{ArrowRight}')
    const order = await screen.findByRole('menu', { name: 'Order' })
    await waitFor(() => expect(order).toContainElement(document.activeElement as HTMLElement))
    await user.click(within(order).getByRole('menuitemradio', { name: 'Newest' }))
    expect(state().order).toEqual(['newest'])
    await user.click(within(order).getByRole('menuitemradio', { name: 'Oldest' }))
    expect(state().order).toEqual(['oldest'])

    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(screen.queryByRole('menu', { name: 'Order' })).not.toBeInTheDocument())
    expect(screen.getByRole('menuitem', { name: 'Order' })).toHaveFocus()
    expect(screen.getByRole('menu', { name: 'Filters' })).toBeInTheDocument()
  })

  it('on a phone comes up from below, and the choices open in place', async () => {
    onPhone()
    const user = userEvent.setup()
    render(<Sample />)

    const button = screen.getByRole('button', { name: 'Filters' })
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    await user.click(button)
    const sheet = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(sheet).getByRole('button', { name: 'Clear filters' })).toHaveAttribute('aria-disabled', 'true')
    await user.click(within(sheet).getByRole('checkbox', { name: 'Urgent' }))
    expect(within(sheet).getByRole('checkbox', { name: 'Urgent' })).toBeChecked()

    const category = within(sheet).getByRole('button', { name: 'Category' })
    expect(category).toHaveAttribute('aria-expanded', 'false')
    await user.click(category)
    await user.click(within(within(sheet).getByRole('group', { name: 'Category' })).getByRole('checkbox', { name: 'Documents' }))
    await user.click(within(sheet).getByRole('button', { name: 'Order' }))
    expect(within(sheet).queryByRole('group', { name: 'Category' })).not.toBeInTheDocument()
    await user.click(within(sheet).getByRole('radio', { name: 'Oldest' }))
    expect(state()).toEqual({ urgent: true, kinds: ['b'], since: [], order: ['oldest'] })
    await user.click(within(sheet).getByRole('button', { name: 'Order' }))
    expect(within(sheet).queryByRole('radio')).not.toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: 'Clear filters' }))
    expect(state()).toEqual({ urgent: false, kinds: [], since: [], order: ['oldest'] })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('FilterTags', () => {
  it('draws nothing while no filter is on', () => {
    const { container } = render(<FilterTags label="Filters on" tags={[]} removeLabel={(name) => `Remove ${name}`} clearLabel="Clear filters" onClear={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows each filter in a tag that takes it away, and a way to take all away', async () => {
    const user = userEvent.setup()
    const removed: string[] = []
    render(<FilterTags label="Filters on" removeLabel={(name) => `Remove ${name}`} clearLabel="Clear filters" onClear={() => removed.push('all')}
      tags={[{ id: 'u', label: 'Urgent', onRemove: () => removed.push('u') }, { id: 'c', label: 'Documents', onRemove: () => removed.push('c') }]} />)

    const group = screen.getByRole('group', { name: 'Filters on' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Urgent', 'Documents', 'Clear filters'])
    await user.click(within(group).getByRole('button', { name: 'Remove Documents' }))
    await user.click(within(group).getByRole('button', { name: 'Clear filters' }))
    expect(removed).toEqual(['c', 'all'])
  })
})
