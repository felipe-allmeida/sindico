import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Pager } from './Pager'

const meta = {
  title: 'Navigation/Pager',
  component: Pager,
  parameters: { layout: 'padded' },
  args: { label: 'Pages of the people', page: 1, total: 554, onChange: fn() },
} satisfies Meta<typeof Pager>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const LastPage: Story = { args: { page: 28 } }
