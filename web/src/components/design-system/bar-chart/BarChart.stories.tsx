import type { Meta, StoryObj } from '@storybook/react-vite'
import { BarChart } from './BarChart'

const meta = {
  title: 'Charts/BarChart',
  component: BarChart,
  parameters: { layout: 'padded' },
  args: {
    title: 'Tickets by month',
    description: 'Compares opened and closed tickets for the first three months of the year.',
    dataLabel: 'View ticket counts',
    categoryLabel: 'Month',
    series: [{ id: 'opened', label: 'Opened' }, { id: 'closed', label: 'Closed' }],
    data: [
      { category: 'January', values: { opened: 18, closed: 15 } },
      { category: 'February', values: { opened: 22, closed: 19 } },
      { category: 'March', values: { opened: 14, closed: 17 } },
    ],
  },
  argTypes: { title: { control: 'text' }, height: { control: { type: 'number', min: 160 } } },
} satisfies Meta<typeof BarChart>

export default meta
type Story = StoryObj<typeof meta>

export const Grouped: Story = {}
