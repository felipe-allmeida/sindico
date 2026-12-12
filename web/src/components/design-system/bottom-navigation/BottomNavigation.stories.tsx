import type { Meta, StoryObj } from '@storybook/react-vite'
import { useArgs } from 'storybook/preview-api'
import { fn } from 'storybook/test'
import { BottomNavigation } from './BottomNavigation'

const meta = {
  title: 'Navigation/BottomNavigation',
  component: BottomNavigation,
  parameters: { layout: 'padded' },
  args: {
    label: 'Resident navigation',
    value: 'notices',
    items: [
      { value: 'notices', label: 'Notices' },
      { value: 'tickets', label: 'Tickets' },
      { value: 'reservations', label: 'Reservations' },
    ],
    onChange: fn(),
  },
  argTypes: { label: { control: 'text' } },
} satisfies Meta<typeof BottomNavigation>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: function NavigationStory(args) {
    const [{ value }, updateArgs] = useArgs<typeof args>()
    return <BottomNavigation {...args} value={value} onChange={(nextValue) => {
      updateArgs({ value: nextValue })
      args.onChange?.(nextValue)
    }} />
  },
}
