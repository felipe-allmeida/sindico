import type { Meta, StoryObj } from '@storybook/react-vite'
import { Typography } from '../typography/Typography'
import { Stack } from './Stack'

const meta = {
  title: 'Layout/Stack',
  component: Stack,
  args: { spacing: 2, children: <><Typography>Building notices</Typography><Typography>Elevator maintenance on Friday.</Typography></> },
} satisfies Meta<typeof Stack>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
