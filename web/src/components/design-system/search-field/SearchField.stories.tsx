import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { SearchField } from './SearchField'

const meta = {
  title: 'Inputs/SearchField',
  component: SearchField,
  args: { label: 'Search by number or name', value: '', onChange: () => {} },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return <SearchField {...args} value={value} onChange={setValue} />
  },
} satisfies Meta<typeof SearchField>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const Typed: Story = { args: { value: '101' } }
