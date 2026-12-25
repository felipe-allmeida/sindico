import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ListRow } from '../list-row/ListRow'
import { ListGroup } from './ListGroup'

describe('ListGroup', () => {
  it('names its rows with the band, which also says how many they are', () => {
    render(
      <MemoryRouter>
        <ListGroup name="Overdue" count={1}><ListRow to="/a" title="Fire extinguishers" /></ListGroup>
        <ListGroup name="To do" count={2}><ListRow to="/b" title="Lift maintenance" /><ListRow to="/c" title="Water tank" /></ListGroup>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { level: 3, name: 'Overdue 1' })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Overdue 1' })).getAllByRole('listitem')).toHaveLength(1)
    expect(within(screen.getByRole('list', { name: 'To do 2' })).getAllByRole('listitem')).toHaveLength(2)
  })

  it('leaves the number out when it is not given, and takes the level of the heading', () => {
    render(<MemoryRouter><ListGroup name="Without a report" headingLevel="h4"><ListRow to="/a" title="Grease trap" /></ListGroup></MemoryRouter>)

    expect(screen.getByRole('heading', { level: 4, name: 'Without a report' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Without a report' })).toBeInTheDocument()
  })
})
