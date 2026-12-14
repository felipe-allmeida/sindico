import type { Meta, StoryObj } from '@storybook/react-vite'
import { LineChart } from './LineChart'

const meta = {
  title: 'Charts/LineChart',
  component: LineChart,
  parameters: { layout: 'padded' },
  args: {
    title: 'Common area reservations',
    description: 'Shows how the number of reservations changed from January to April.',
    dataLabel: 'View reservation counts',
    categoryLabel: 'Month',
    series: [{ id: 'reservations', label: 'Reservations' }],
    data: [
      { category: 'January', values: { reservations: 29 } },
      { category: 'February', values: { reservations: 32 } },
      { category: 'March', values: { reservations: 27 } },
      { category: 'April', values: { reservations: 38 } },
    ],
  },
  argTypes: { title: { control: 'text' }, height: { control: { type: 'number', min: 160 } } },
} satisfies Meta<typeof LineChart>

export default meta
type Story = StoryObj<typeof meta>

export const Trend: Story = {}
