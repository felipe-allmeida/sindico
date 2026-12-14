import Box from '@mui/material/Box'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { TextField } from './TextField'

const meta = {
  title: 'Inputs/TextField',
  component: TextField,
  decorators: [
    (Story) => <Box sx={{ width: '24rem', maxWidth: '100%' }}><Story /></Box>,
  ],
  args: { label: 'Email address', type: 'email', autoComplete: 'email', onChange: fn() },
  argTypes: {
    label: { control: 'text' },
    helperText: { control: 'text' },
    variant: { control: 'select', options: ['outlined', 'filled', 'standard'] },
    error: { control: 'boolean' },
    disabled: { control: 'boolean' },
    required: { control: 'boolean' },
    multiline: { control: 'boolean' },
    fullWidth: { control: 'boolean' },
  },
} satisfies Meta<typeof TextField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = { args: { helperText: 'Use the address where you receive building notices.' } }
export const Required: Story = { args: { required: true, helperText: 'This field is required.' } }
export const Error: Story = {
  args: { error: true, defaultValue: 'morador', helperText: 'Enter a valid email address.' },
}
export const Multiline: Story = {
  args: { label: 'Description', type: 'text', autoComplete: undefined, multiline: true, minRows: 3 },
}
export const Disabled: Story = { args: { disabled: true, defaultValue: 'resident@example.test' } }
export const IntrinsicWidth: Story = { args: { fullWidth: false } }
