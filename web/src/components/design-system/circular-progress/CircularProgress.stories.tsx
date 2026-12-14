import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircularProgress } from './CircularProgress'

const meta = {
  title: 'Feedback/CircularProgress',
  component: CircularProgress,
  args: { label: 'Requests answered on time', value: 75 },
} satisfies Meta<typeof CircularProgress>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Loading: Story = { args: { label: 'Loading requests', value: undefined } }
