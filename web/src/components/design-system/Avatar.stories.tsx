import type { Meta, StoryObj } from '@storybook/react-vite'
import { Avatar } from './Avatar'

const meta = {
  title: 'Display/Avatar',
  component: Avatar,
  args: { alt: 'Remy Sharp', children: 'RS' },
  argTypes: {
    alt: { control: 'text' },
    children: { control: 'text' },
    src: { control: 'text' },
    variant: { control: 'select', options: ['circular', 'rounded', 'square'] },
  },
} satisfies Meta<typeof Avatar>

export default meta
type Story = StoryObj<typeof meta>

export const Initials: Story = {}
export const Photo: Story = { args: { src: 'https://mui.com/static/images/avatar/1.jpg' } }
export const Rounded: Story = { args: { variant: 'rounded' } }
