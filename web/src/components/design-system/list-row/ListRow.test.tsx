import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { List } from '../list/List'
import { ListRow } from './ListRow'

describe('ListRow that opens an address', () => {
  it('is one link from side to side, with the title, the detail and the part in red read as words', () => {
    render(<MemoryRouter><List dividers aria-label="Deadlines"><ListRow to="/commitments" title="Fire extinguishers" detail="Every year" alert="overdue for 6 days" /></List></MemoryRouter>)

    const row = within(screen.getByRole('list', { name: 'Deadlines' })).getByRole('listitem')
    const link = within(row).getByRole('link', { name: 'Fire extinguishers Every year · overdue for 6 days' })
    expect(link).toHaveAttribute('href', '/commitments')
    expect(link).toHaveStyle({ minHeight: '54px', width: '100%' })
    expect(within(link).getByText('overdue for 6 days').tagName).toBe('STRONG')
    expect(within(row).queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when it happened at the end of the detail and marks the row of the item open beside the list', () => {
    render(
      <MemoryRouter>
        <List dividers aria-label="Notices">
          <ListRow to="/notices?notice=1" title="Water off on Thursday" detail="The pump of the tank goes through maintenance." meta="09:12" current />
          <ListRow to="/notices?notice=2" title="Assembly in January" detail="On the 20th." meta="04/12" />
        </List>
      </MemoryRouter>,
    )

    const open = screen.getByRole('link', { name: 'Water off on Thursday The pump of the tank goes through maintenance. 09:12' })
    expect(open).toHaveAttribute('aria-current', 'true')
    expect(screen.getByRole('link', { name: 'Assembly in January On the 20th. 04/12' })).not.toHaveAttribute('aria-current')
  })

  it('takes the person to the address when any part of it is pressed', async () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<List dividers><ListRow to="/accounts" title="3 expenses without a receipt" detail="In December" /></List>} />
          <Route path="/accounts" element={<h1>Accounts</h1>} />
        </Routes>
      </MemoryRouter>,
    )

    await userEvent.setup().click(screen.getByText('In December'))
    expect(screen.getByRole('heading', { name: 'Accounts' })).toBeVisible()
  })

  it('shows only the red part when there is no other detail, and no second line when there is none', () => {
    render(<MemoryRouter><List dividers><ListRow to="/a" title="Leak in the garage" alert="Urgent" /><ListRow to="/b" title="Units" /></List></MemoryRouter>)

    expect(screen.getByRole('link', { name: 'Leak in the garage Urgent' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Units' })).toBeInTheDocument()
  })

  it('keeps the space of a row to itself inside a list with dividers, with a line between the rows', () => {
    render(<MemoryRouter><List dividers><ListRow to="/a" title="First" /><ListRow to="/b" title="Second" /></List></MemoryRouter>)

    const [first, second] = screen.getAllByRole('listitem')
    expect(first).toHaveStyle({ paddingTop: '0px', paddingBottom: '0px' })
    expect(second).toHaveStyle({ paddingTop: '0px', paddingBottom: '0px', borderTopStyle: 'solid' })
  })
})

describe('ListRow and what comes before the title', () => {
  it('reads a date at the start and the question over the answer, in that order', () => {
    render(
      <MemoryRouter>
        <List dividers>
          <ListRow to="/a" start={{ day: '17', month: 'Dec' }} title="Lift maintenance" detail="Every month" />
          <ListRow to="/b" overline="How is the cash?" title="R$ 69,850" detail="14% more than on 30/11" />
        </List>
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: '17 Dec Lift maintenance Every month' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'How is the cash? R$ 69,850 14% more than on 30/11' })).toBeInTheDocument()
  })

  it('hides the icon at the start and the arrow at the end from a screen reader', () => {
    render(<MemoryRouter><List dividers><ListRow to="/a" start="Wallet" title="Accounts" /></List></MemoryRouter>)

    const link = screen.getByRole('link', { name: 'Accounts' })
    const icons = [...link.querySelectorAll('svg')]
    expect(icons).toHaveLength(2)
    for (const icon of icons) expect(icon).toHaveAttribute('aria-hidden', 'true')
  })

  it('cuts a long title in one line unless asked to wrap it', () => {
    render(<MemoryRouter><List dividers><ListRow to="/a" title="Cut" /><ListRow to="/b" title="Wrapped" wrap /></List></MemoryRouter>)

    expect(screen.getByText('Cut')).toHaveStyle({ whiteSpace: 'nowrap' })
    expect(screen.getByText('Wrapped')).not.toHaveStyle({ whiteSpace: 'nowrap' })
  })
})

describe('ListRow that opens what it holds', () => {
  it('opens the content right below, in the same item, and closes it again', async () => {
    const user = userEvent.setup()
    render(<List dividers><ListRow title="Water tank cleaning" detail="Every 6 months"><p>Done by the same company since 2024.</p></ListRow></List>)

    const row = screen.getByRole('listitem')
    const button = within(row).getByRole('button', { name: 'Water tank cleaning Every 6 months' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveStyle({ minHeight: '54px' })
    expect(screen.queryByRole('region')).not.toBeInTheDocument()

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    const region = within(row).getByRole('region', { name: 'Water tank cleaning' })
    expect(region).toHaveTextContent('Done by the same company since 2024.')
    expect(button).toHaveAttribute('aria-controls', region.id)

    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('turns the arrow down while it is open', async () => {
    render(<List dividers><ListRow title="Water tank cleaning"><p>Details</p></ListRow></List>)

    const button = screen.getByRole('button', { name: 'Water tank cleaning' })
    const arrow = button.querySelector('svg')!.parentElement!
    expect(arrow).not.toHaveStyle({ transform: 'rotate(90deg)' })
    await userEvent.setup().click(button)
    expect(arrow).toHaveStyle({ transform: 'rotate(90deg)' })
  })

  it('opens with the keyboard and can start open', async () => {
    const user = userEvent.setup()
    render(<List dividers><ListRow title="Closed"><p>First content</p></ListRow><ListRow title="Open" defaultOpen><p>Second content</p></ListRow></List>)

    expect(screen.getByText('Second content')).toBeVisible()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Closed' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('First content')).toBeVisible()
  })

  it('names an inline row by its title and how it stands, and shows the whole title in a balloon', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><List dividers><ListRow to="/tickets/1" start="MailOpen" title="Leak in the garage" detail="Urgent" alert="answer by 13:41" inline /></List></MemoryRouter>)

    const link = screen.getByRole('link', { name: 'Leak in the garage, Urgent, answer by 13:41' })
    expect(link).toHaveAttribute('href', '/tickets/1')
    await user.hover(link)
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Leak in the garage')
  })
})
