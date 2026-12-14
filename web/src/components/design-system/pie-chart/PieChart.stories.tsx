import type { Meta, StoryObj } from '@storybook/react-vite'
import { PieChart } from './PieChart'

const meta = {
  title: 'Charts/PieChart',
  component: PieChart,
  parameters: { layout: 'padded' },
  args: {
    title: 'Tickets by status',
    description: 'Shows the share of tickets in each status.',
    dataLabel: 'View status counts',
    categoryLabel: 'Status',
    valueLabel: 'Tickets',
    data: [
      { id: 'open', label: 'Open', value: 7 },
      { id: 'in-progress', label: 'In progress', value: 4 },
      { id: 'closed', label: 'Closed', value: 19 },
    ],
  },
  argTypes: { title: { control: 'text' }, height: { control: { type: 'number', min: 160 } } },
} satisfies Meta<typeof PieChart>

export default meta
type Story = StoryObj<typeof meta>

export const StatusBreakdown: Story = {}
