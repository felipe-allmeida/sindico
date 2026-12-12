import type { Meta, StoryObj } from '@storybook/react-vite'
import { Typography } from './Typography'

const meta = {
  title: 'Content/Typography',
  component: Typography,
  args: { component: 'h2', variant: 'h5', children: 'Building notices' },
} satisfies Meta<typeof Typography>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
