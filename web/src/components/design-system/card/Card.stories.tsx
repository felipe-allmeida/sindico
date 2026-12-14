import Box from '@mui/material/Box'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Button } from '../button/Button'
import { Card } from './Card'

const meta = {
  title: 'Display/Card',
  component: Card,
  args: { title: 'Maintenance notice', children: 'The elevator inspection is scheduled for Friday.' },
  decorators: [(Story) => <Box sx={{ width: '24rem', maxWidth: '100%' }}><Story /></Box>],
  argTypes: {
    title: { control: 'text' },
    children: { control: 'text' },
    variant: { control: 'select', options: ['elevation', 'outlined'] },
  },
} satisfies Meta<typeof Card>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Elevated: Story = { args: { variant: 'elevation' } }
export const WithAction: Story = {
  args: {
    title: 'Annual elevator maintenance notice',
    action: { label: 'View notice', onClick: fn() },
  },
}
export const WithFooterActions: Story = { args: { actions: <Button onClick={fn()}>View notice</Button> } }
