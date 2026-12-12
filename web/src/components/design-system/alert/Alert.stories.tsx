import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Alert } from './Alert'
import { Button } from '../button/Button'

const meta = {
  title: 'Feedback/Alert',
  component: Alert,
  args: { severity: 'info', children: 'The pool will reopen on Monday.' },
  argTypes: {
    children: { control: 'text' },
    severity: { control: 'select', options: ['info', 'success', 'warning', 'error'] },
    variant: { control: 'select', options: ['standard', 'outlined', 'filled'] },
  },
} satisfies Meta<typeof Alert>

export default meta
type Story = StoryObj<typeof meta>

export const Info: Story = {}
export const Success: Story = { args: { severity: 'success', children: 'Your notice was published.' } }
export const Warning: Story = { args: { severity: 'warning', children: 'This common area closes in one hour.' } }
export const Error: Story = { args: { severity: 'error', children: 'Your reservation could not be saved.' } }

export const Dismissible: Story = {
  render: function DismissibleAlert(args) {
    const [open, setOpen] = useState(true)
    return open
      ? <Alert {...args} onClose={() => setOpen(false)} />
      : <Button onClick={() => setOpen(true)}>Show alert</Button>
  },
}
