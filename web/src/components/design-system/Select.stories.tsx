import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Select } from './Select'

const meta = {
  title: 'Inputs/Select',
  component: Select,
  parameters: { layout: 'padded' },
  argTypes: {
    label: { control: 'text' },
    helperText: { control: 'text' },
    error: { control: 'boolean' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
  },
  args: {
    label: 'Common area',
    options: [
      { value: 'party-room', label: 'Party room' },
      { value: 'terrace', label: 'Terrace' },
      { value: 'pool', label: 'Pool', disabled: true },
    ],
    onChange: fn(),
  },
} satisfies Meta<typeof Select>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Selected: Story = { args: { defaultValue: 'terrace' } }
export const Error: Story = { args: { error: true, helperText: 'Choose a common area.' } }
export const Disabled: Story = { args: { disabled: true, defaultValue: 'terrace' } }
