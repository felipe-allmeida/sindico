import type { Meta, StoryObj } from '@storybook/react-vite'
import { Icon, iconNames } from './Icon'

const meta = {
  title: 'Display/Icon',
  component: Icon,
  args: { name: 'Home', size: 22 },
  argTypes: {
    name: { control: 'select', options: iconNames },
    size: { control: 'select', options: [16, 22, 28] },
  },
} satisfies Meta<typeof Icon>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const BesideAWord: Story = { args: { name: 'Logout', size: 16 } }
