import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListItem } from '../list-item/ListItem'
import { List } from './List'

const meta = {
  title: 'Content/List',
  component: List,
  args: { ordered: true, 'aria-label': 'Latest events', children: <><ListItem>Notice published</ListItem><ListItem>Request opened</ListItem></> },
} satisfies Meta<typeof List>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
