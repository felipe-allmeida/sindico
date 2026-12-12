import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar } from '../avatar/Avatar'
import { Chip } from './Chip'

const meta = {
  title: 'Display/Chip',
  component: Chip,
  args: { label: 'Published' },
  argTypes: {
    label: { control: 'text' },
    color: { control: 'select', options: ['default', 'primary', 'secondary', 'info', 'success', 'warning', 'error'] },
    variant: { control: 'select', options: ['filled', 'outlined'] },
    size: { control: 'select', options: ['small', 'medium'] },
  },
} satisfies Meta<typeof Chip>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Outlined: Story = { args: { variant: 'outlined' } }
export const Success: Story = { args: { color: 'success' } }
export const WithAvatar: Story = { args: { label: 'Remy Sharp', avatar: <Avatar alt="">RS</Avatar> } }
