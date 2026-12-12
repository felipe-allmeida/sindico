import type { Meta, StoryObj } from '@storybook/react-vite'
import { Link } from './Link'

const meta = {
  title: 'Navigation/Link',
  component: Link,
  args: {
    href: 'https://mui.com/material-ui/react-link/',
    children: 'Read the Material UI Link documentation',
    target: '_blank',
    rel: 'noopener noreferrer',
  },
  argTypes: { children: { control: 'text' }, underline: { control: 'select', options: ['always', 'hover', 'none'] } },
} satisfies Meta<typeof Link>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
