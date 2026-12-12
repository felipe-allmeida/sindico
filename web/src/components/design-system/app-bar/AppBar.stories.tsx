import Typography from '@mui/material/Typography'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AppBar } from './AppBar'

const meta = {
  title: 'Navigation/AppBar',
  component: AppBar,
  parameters: { layout: 'padded' },
  args: {
    label: 'Building portal',
    position: 'static',
    children: <Typography component="span" variant="h6">Building portal</Typography>,
  },
  argTypes: { label: { control: 'text' } },
} satisfies Meta<typeof AppBar>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
