import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router'
import { List } from '../list/List'
import { ListRow } from './ListRow'

const meta: Meta<typeof ListRow> = {
  title: 'Content/ListRow',
  component: ListRow,
  decorators: [(Story) => <MemoryRouter><List dividers aria-label="Deadlines"><Story /></List></MemoryRouter>],
}

export default meta
type Story = StoryObj<typeof ListRow>

export const Default: Story = { render: () => <ListRow to="/commitments" title="Fire extinguishers" detail="Every year" /> }

export const Overdue: Story = {
  render: () => <ListRow to="/commitments" start={{ day: '17', month: 'Dec' }} title="Fire extinguishers" detail="Every year" alert="overdue for 6 days" />,
}

export const WithIcon: Story = { render: () => <ListRow to="/accounts" start="Wallet" title="3 expenses without a receipt" detail="In December" /> }

export const QuestionAndAnswer: Story = {
  render: () => <ListRow to="/accounts" overline="How is the cash?" title="R$ 69,850" detail="14% more than on 30/11" wrap />,
}

export const OpensBelow: Story = {
  render: () => <ListRow title="Water tank cleaning" detail="Every 6 months">Done by the same company since 2024.</ListRow>,
}
