import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router'
import { PeriodFilter, usePeriod } from './PeriodFilter'

const options = [
  { value: 'month', label: 'This month', detail: '1 to 23 December' },
  { value: 'thirty', label: '30 days', detail: '24 November to 23 December' },
  { value: 'previous', label: 'Last month', detail: '1 to 30 November' },
  { value: 'year', label: 'This year', detail: 'January to December' },
]

/** The filter with its choice kept in the address, as a screen uses it. */
function InAddress() {
  return <PeriodFilter {...usePeriod(['month', 'thirty', 'previous', 'year'], 'month')} options={options} />
}

const meta: Meta<typeof PeriodFilter> = {
  title: 'Inputs/PeriodFilter',
  component: PeriodFilter,
  parameters: { layout: 'padded' },
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
}

export default meta
type Story = StoryObj<typeof PeriodFilter>

export const Default: Story = { render: () => <InAddress /> }
