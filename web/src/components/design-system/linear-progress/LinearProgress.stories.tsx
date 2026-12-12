import type { Meta, StoryObj } from '@storybook/react-vite'
import { LinearProgress } from './LinearProgress'

const meta = {
  title: 'Feedback/LinearProgress',
  component: LinearProgress,
  parameters: { layout: 'padded' },
  argTypes: {
    label: { control: 'text' },
  },
} satisfies Meta<typeof LinearProgress>

export default meta
type Story = StoryObj<typeof LinearProgress>

export const Indeterminate: Story = { args: { label: 'Loading notices' } }
export const Determinate: Story = { args: { label: 'Uploading document', variant: 'determinate', value: 42 } }
export const Buffer: Story = { args: { label: 'Streaming inspection video', variant: 'buffer', value: 42, valueBuffer: 70 } }
export const Query: Story = { args: { label: 'Contacting the server', variant: 'query' } }
