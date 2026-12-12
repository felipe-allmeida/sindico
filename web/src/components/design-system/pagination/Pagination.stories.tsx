import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Pagination } from './Pagination'

const meta = {
  title: 'Navigation/Pagination',
  component: Pagination,
  args: { label: 'Notice pages', count: 5, onChange: fn() },
  argTypes: {
    label: { control: 'text' },
    count: { control: { type: 'number', min: 1 } },
    showFirstButton: { control: 'boolean' },
    showLastButton: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof Pagination>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithFirstAndLast: Story = { args: { count: 24, defaultPage: 8, showFirstButton: true, showLastButton: true } }
