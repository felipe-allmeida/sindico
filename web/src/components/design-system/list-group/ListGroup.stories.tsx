import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router'
import { ListRow } from '../list-row/ListRow'
import { ListGroup } from './ListGroup'

const meta = {
  title: 'Content/ListGroup',
  component: ListGroup,
  args: {
    name: 'Overdue',
    count: 1,
    children: <ListRow to="/commitments" start={{ day: '17', month: 'Dec' }} title="Fire extinguishers" detail="Every year" alert="overdue for 6 days" />,
  },
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
} satisfies Meta<typeof ListGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
