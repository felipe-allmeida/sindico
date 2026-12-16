import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Tabs } from './Tabs'

const meta = {
  title: 'Navigation/Tabs',
  component: Tabs,
  parameters: { layout: 'padded' },
  args: {
    label: 'Ticket details',
    items: [
      { value: 'summary', label: 'Summary', content: 'The elevator inspection is planned for Friday.' },
      { value: 'updates', label: 'Updates', content: 'The building manager confirmed the appointment.' },
      { value: 'files', label: 'Attachments', content: 'No attachments.', disabled: true },
    ],
    onChange: fn(),
  },
  argTypes: { label: { control: 'text' } },
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithInitialSelection: Story = { args: { defaultValue: 'updates' } }
export const WithCounts: Story = {
  args: {
    items: [
      { value: 'deadlines', label: 'Deadlines', content: 'The elevator report is past due.', count: { value: 3, tone: 'bad', label: '3 need attention' } },
      { value: 'contract', label: 'Contract', content: 'Two answers came late this month.', count: { value: 2, tone: 'wait', label: '2 need attention' } },
    ],
  },
}
