import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { RadioGroup } from './RadioGroup'

const meta = {
  title: 'Inputs/RadioGroup',
  component: RadioGroup,
  argTypes: {
    label: { control: 'text' },
    helperText: { control: 'text' },
    row: { control: 'boolean' },
    error: { control: 'boolean' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
  },
  args: {
    label: 'Notification frequency',
    name: 'frequency',
    options: [
      { value: 'daily', label: 'Daily' },
      { value: 'weekly', label: 'Weekly' },
    ],
    defaultValue: 'weekly',
    onChange: fn(),
  },
} satisfies Meta<typeof RadioGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Row: Story = { args: { row: true } }
export const Error: Story = {
  args: { defaultValue: undefined, required: true, error: true, helperText: 'Choose a frequency.' },
}
export const Disabled: Story = { args: { disabled: true } }
