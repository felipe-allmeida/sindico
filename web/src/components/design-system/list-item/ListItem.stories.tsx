import type { Meta, StoryObj } from '@storybook/react-vite'
import { List } from '../list/List'
import { ListItem } from './ListItem'

const meta = {
  title: 'Content/ListItem',
  component: ListItem,
  decorators: [(Story) => <List><Story /></List>],
  args: { children: 'Notice published' },
} satisfies Meta<typeof ListItem>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
